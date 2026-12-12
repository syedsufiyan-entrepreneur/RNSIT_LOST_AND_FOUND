import { Prisma, type ReportStatus, type ItemReport } from "@prisma/client";
import { randomInt } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { canTransition, isActive } from "@/lib/status";
import { scoreMatch } from "@/lib/matching";
import type { z } from "zod";
import type { reportSchema } from "@/lib/validation";

type Tx = Prisma.TransactionClient;
const MATCHABLE: ReportStatus[] = ["searching", "match_found", "connection_requested"];
const dateStr = (d: Date) => d.toISOString().slice(0, 10);

export const notify = (tx: Tx, user_id: string, type: string, title: string, body?: string | null, link?: string | null) =>
  tx.notification.create({ data: { user_id, type, title, body: body ?? null, link: link ?? null } });

/** The single place where a report's status changes: validates the transition, writes history, notifies the owner. */
export async function transition(tx: Tx, report: Pick<ItemReport, "id" | "status" | "user_id" | "report_number">, to: ReportStatus, actor: string | null, reason?: string) {
  if (report.status === to) return;
  if (!canTransition(report.status, to)) throw new AppError(`Invalid status change: ${report.status} → ${to}`);
  await tx.itemReport.update({ where: { id: report.id }, data: { status: to, resolved_at: to === "recovered" ? new Date() : undefined } });
  await tx.reportStatusHistory.create({ data: { report_id: report.id, from_status: report.status, to_status: to, actor_id: actor, reason: reason ?? null } });
  await notify(tx, report.user_id, "status_change", `Report ${report.report_number} updated`, `Status changed to ${to.replace(/_/g, " ")}`, `/reports/${report.id}`);
}
const fresh = (tx: Tx, id: string) => tx.itemReport.findUniqueOrThrow({ where: { id } });

// ---------- Reports ----------
export async function createReport(userId: string, input: z.output<typeof reportSchema>) {
  if (input.image_path) {
    const img = await prisma.imageFile.findFirst({ where: { id: input.image_path, user_id: userId }, select: { id: true } });
    if (!img) throw new AppError("Invalid image. Please upload it again.");
  }
  const year = new Date().getFullYear();
  const prefix = input.type === "lost" ? "L" : "F";
  const report = await prisma.$transaction(async (tx) => {
    const c = await tx.counter.upsert({ where: { key: `${prefix}-${year}` }, create: { key: `${prefix}-${year}`, value: 1 }, update: { value: { increment: 1 } } });
    const number = `RNS-${prefix}-${year}-${String(c.value).padStart(4, "0")}`;
    const r = await tx.itemReport.create({ data: {
      report_number: number, type: input.type, user_id: userId, item_name: input.item_name, category: input.category, description: input.description,
      brand: input.brand ?? null, color: input.color ?? null, event_date: new Date(input.event_date), event_time: input.event_time ?? null,
      location: input.location, distinguishing_features: input.distinguishing_features ?? null, image_path: input.image_path ?? null } });
    if (input.verification_info || input.handover_location || input.contact_preference)
      await tx.reportPrivate.create({ data: { report_id: r.id, verification_info: input.verification_info ?? null, handover_location: input.handover_location ?? null, contact_preference: input.contact_preference ?? null } });
    await tx.reportStatusHistory.create({ data: { report_id: r.id, to_status: "searching", actor_id: userId, reason: "Report submitted" } });
    await notify(tx, userId, "submitted", `Report ${number} submitted`, input.item_name, `/reports/${r.id}`);
    return r;
  });
  await runMatching(report.id).catch((e) => console.error("matching failed", e));   // a matching error must not lose the report
  return report.id;
}

export async function runMatching(reportId: string) {
  const r = await prisma.itemReport.findUnique({ where: { id: reportId } });
  if (!r || !MATCHABLE.includes(r.status)) return 0;
  // Narrow candidates in the database (same category or the catch-all "other", event within 60 days, newest first)
  // instead of scoring an arbitrary 500 rows in memory.
  const DAY = 86400000;
  const others = await prisma.itemReport.findMany({
    where: { type: r.type === "lost" ? "found" : "lost", user_id: { not: r.user_id }, status: { in: MATCHABLE }, moderation: { in: ["pending", "approved"] },
      event_date: { gte: new Date(r.event_date.getTime() - 60 * DAY), lte: new Date(r.event_date.getTime() + 60 * DAY) },
      ...(r.category !== "other" ? { category: { in: [r.category, "other"] } } : {}) },
    orderBy: { created_at: "desc" }, take: 300 });
  const cand = (x: ItemReport) => ({ item_name: x.item_name, category: x.category, description: x.description, brand: x.brand, color: x.color, event_date: dateStr(x.event_date), location: x.location, distinguishing_features: x.distinguishing_features });
  let created = 0;
  for (const o of others) {
    const s = scoreMatch(cand(r), cand(o));
    if (!s.isMatch) continue;
    const [lost, found] = r.type === "lost" ? [r, o] : [o, r];
    const breakdown = Object.fromEntries(Object.entries(s.parts).map(([k, v]) => [k, Math.round(v * 100)]));
    try {
      await prisma.$transaction(async (tx) => {
        await tx.itemMatch.create({ data: { lost_report_id: lost.id, found_report_id: found.id, score: s.score, breakdown } });
        for (const id of [r.id, o.id]) { const cur = await fresh(tx, id); if (cur.status === "searching") await transition(tx, cur, "match_found", null, "Potential match found"); }
        await notify(tx, r.user_id, "match", `Possible match for ${r.report_number}`, `${o.item_name} (score ${Math.round(s.score)}/100)`, "/matches");
        await notify(tx, o.user_id, "match", `Possible match for ${o.report_number}`, `${r.item_name} (score ${Math.round(s.score)}/100)`, "/matches");
      });
      created++;
    } catch (e) { if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e; }   // P2002 = duplicate pair, already matched
  }
  return created;
}

const REVERT: Partial<Record<ReportStatus, ReportStatus>> = { connection_requested: "match_found", connection_accepted: "searching", verification: "searching", ready_for_handover: "verification" };
async function revert(tx: Tx, id: string, actor: string, reason: string) {
  for (let i = 0; i < 3; i++) {
    const cur = await fresh(tx, id); const next = REVERT[cur.status];
    if (!next) return;
    await transition(tx, cur, next, actor, reason);
    if (next === "searching" || next === "match_found") return;
  }
}

export async function cancelReport(userId: string, reportId: string, reason?: string | null) {
  const r = await prisma.itemReport.findFirst({ where: { id: reportId, user_id: userId } });
  if (!r) throw new AppError("Report not found");
  if (!isActive(r.status)) throw new AppError("This report can no longer be cancelled.");
  await prisma.$transaction(async (tx) => {
    const matches = await tx.itemMatch.findMany({ where: { OR: [{ lost_report_id: r.id }, { found_report_id: r.id }], status: { in: ["suggested", "requested", "accepted"] } }, include: { connection: true } });
    for (const m of matches) {
      const otherId = m.lost_report_id === r.id ? m.found_report_id : m.lost_report_id;
      if (m.connection && ["pending", "accepted"].includes(m.connection.status)) {
        await tx.connectionRequest.update({ where: { id: m.connection.id }, data: { status: "cancelled" } });
        await revert(tx, otherId, userId, "The other report was cancelled");
      }
      await tx.itemMatch.update({ where: { id: m.id }, data: { status: "dismissed" } });
    }
    await transition(tx, await fresh(tx, r.id), "cancelled", userId, reason || "Cancelled by reporter");
  });
}

// ---------- Connections ----------
const isBlocked = async (a: string, b: string) => !!(await prisma.userBlock.findFirst({ where: { OR: [{ blocker_id: a, blocked_id: b }, { blocker_id: b, blocked_id: a }] } }));

export async function requestConnection(userId: string, matchId: string, message?: string | null) {
  const m = await prisma.itemMatch.findUnique({ where: { id: matchId }, include: { lost: true, found: true } });
  if (!m || ![m.lost.user_id, m.found.user_id].includes(userId)) throw new AppError("Match not found");
  const other = m.lost.user_id === userId ? m.found.user_id : m.lost.user_id;
  if (await isBlocked(userId, other)) throw new AppError("Connection not possible");
  if (m.status !== "suggested") throw new AppError("This match already has a request or was closed.");
  if (m.lost.status !== "match_found" || m.found.status !== "match_found") throw new AppError('Both reports must be in "Potential match found" status.');
  return prisma.$transaction(async (tx) => {
    const request = await tx.connectionRequest.create({ data: { match_id: m.id, requester_id: userId, recipient_id: other, message: message?.slice(0, 500) ?? null } });
    await tx.itemMatch.update({ where: { id: m.id }, data: { status: "requested" } });
    for (const id of [m.lost_report_id, m.found_report_id]) await transition(tx, await fresh(tx, id), "connection_requested", userId, "Connection requested");
    // Open the chat immediately so the owner can explain why the item is theirs and the finder can ask questions.
    const conv = await tx.conversation.create({ data: { connection_id: request.id, participants: { create: [{ user_id: userId }, { user_id: other }] } } });
    await notify(tx, other, "connection_request", "New connection request", `About ${m.lost.report_number} / ${m.found.report_number}`, `/messages/${conv.id}`);
    return conv.id;
  });
}

export async function respondConnection(userId: string, requestId: string, accept: boolean) {
  const c = await prisma.connectionRequest.findUnique({ where: { id: requestId }, include: { match: true } });
  if (!c || c.recipient_id !== userId || c.status !== "pending") throw new AppError("Request not found or already answered.");
  return prisma.$transaction(async (tx) => {
    await tx.connectionRequest.update({ where: { id: c.id }, data: { status: accept ? "accepted" : "declined", responded_at: new Date() } });
    const ids = [c.match.lost_report_id, c.match.found_report_id];
    if (accept) {
      await tx.itemMatch.update({ where: { id: c.match_id }, data: { status: "accepted" } });
      for (const id of ids) await transition(tx, await fresh(tx, id), "connection_accepted", userId, "Connection accepted");
      // The chat already exists because it is opened when the request is created; keep this for older requests.
      const conv = (await tx.conversation.findUnique({ where: { connection_id: c.id } }))
        ?? (await tx.conversation.create({ data: { connection_id: c.id, participants: { create: [{ user_id: c.requester_id }, { user_id: c.recipient_id }] } } }));
      await notify(tx, c.requester_id, "connection_accepted", "Connection accepted", "You can now message each other.", `/messages/${conv.id}`);
      return conv.id;
    }
    await tx.itemMatch.update({ where: { id: c.match_id }, data: { status: "declined" } });
    for (const id of ids) { const cur = await fresh(tx, id); if (cur.status === "connection_requested") await transition(tx, cur, "match_found", userId, "Connection declined"); }
    await notify(tx, c.requester_id, "connection_declined", "Connection declined", "The other person declined your request.", "/matches");
    return undefined;
  });
}

/** Lost-item owner clicks "This is mine" on a found report: start (or reopen) the chat for the matching reports. */
export async function claimFoundReport(userId: string, foundReportId: string) {
  const found = await prisma.itemReport.findUnique({ where: { id: foundReportId }, select: { id: true, type: true, user_id: true } });
  if (!found || found.type !== "found") throw new AppError("Found report not found.");
  if (found.user_id === userId) throw new AppError("This is your own report.");
  const match = await prisma.itemMatch.findFirst({
    where: { found_report_id: foundReportId, lost: { user_id: userId } },
    include: { connection: { include: { conversation: { select: { id: true } } } } },
    orderBy: { score: "desc" },
  });
  if (!match) throw new AppError("No match with your lost reports yet. Report your lost item first so we can compare them.");
  if (match.connection?.conversation) return match.connection.conversation.id;
  if (match.status === "suggested") return requestConnection(userId, match.id, "This item is mine. I would like to verify ownership.");
  if (match.connection) throw new AppError("Your connection request is already open. Please wait for a reply.");
  throw new AppError("This match is no longer open.");
}

async function acceptedRequest(userId: string, requestId: string) {
  const c = await prisma.connectionRequest.findUnique({ where: { id: requestId }, include: { match: { include: { lost: true, found: true } } } });
  if (!c || c.status !== "accepted" || ![c.requester_id, c.recipient_id].includes(userId)) throw new AppError("Not allowed");
  return c;
}
export async function setHandoverStage(userId: string, requestId: string, stage: "verification" | "ready_for_handover") {
  const c = await acceptedRequest(userId, requestId);
  const other = userId === c.requester_id ? c.recipient_id : c.requester_id;
  await prisma.$transaction(async (tx) => {
    for (const id of [c.match.lost_report_id, c.match.found_report_id])
      await transition(tx, await fresh(tx, id), stage, userId, stage === "verification" ? "Ownership verification started" : "Ownership verified; ready for handover");
    await notify(tx, other, "status_change", "Handover update", `Stage: ${stage.replace(/_/g, " ")}`, "/matches");
  });
}
export async function confirmRecovery(userId: string, requestId: string) {
  const c = await acceptedRequest(userId, requestId);
  const { lost, found } = c.match;
  if (lost.status !== "ready_for_handover" || found.status !== "ready_for_handover") throw new AppError('Mark the item "ready for handover" first.');
  await prisma.$transaction(async (tx) => {
    const upd = await tx.connectionRequest.update({ where: { id: c.id }, data: userId === lost.user_id ? { lost_confirmed: true } : { found_confirmed: true } });
    if (upd.lost_confirmed && upd.found_confirmed) {
      for (const r of [lost, found]) { await transition(tx, await fresh(tx, r.id), "recovered", userId, "Both parties confirmed recovery"); await notify(tx, r.user_id, "recovered", "Recovery confirmed", r.report_number, `/reports/${r.id}`); }
      await tx.itemMatch.updateMany({ where: { status: "suggested", OR: [{ lost_report_id: { in: [lost.id, found.id] } }, { found_report_id: { in: [lost.id, found.id] } }] }, data: { status: "dismissed" } });
    } else {
      await notify(tx, userId === lost.user_id ? found.user_id : lost.user_id, "recovery_pending", "Recovery confirmation requested", "The other person confirmed. Please confirm when done.", "/matches");
    }
  });
}
/** The lost-item owner generates the short-lived code shown to the finder at the meeting. */
export async function createHandoverOtp(userId: string, requestId: string) {
  const c = await acceptedRequest(userId, requestId);
  if (userId !== c.match.lost.user_id) throw new AppError("Only the owner of the lost item can create the handover code.");
  if (c.match.lost.status !== "ready_for_handover" || c.match.found.status !== "ready_for_handover") throw new AppError('Mark the item "ready for handover" first.');
  const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const hash = await bcrypt.hash(otp, 10);
  await prisma.connectionRequest.update({
    where: { id: c.id },
    data: { handover_otp_hash: hash, handover_otp_expires_at: new Date(Date.now() + 30 * 60_000) },
  });
  return otp;
}

/** The finder types the owner's code and marks the item as handed over. */
export async function confirmHandoverOtp(userId: string, requestId: string, otp: string) {
  const c = await acceptedRequest(userId, requestId);
  if (userId !== c.match.found.user_id) throw new AppError("Only the person who found the item can confirm the handover.");
  if (!/^\d{6}$/.test(otp)) throw new AppError("Enter the 6-digit code.");
  if (!c.handover_otp_hash || !c.handover_otp_expires_at) throw new AppError("No handover code has been created yet. Ask the owner to show one.");
  if (c.handover_otp_expires_at.getTime() < Date.now()) throw new AppError("This code has expired. Ask the owner to generate a new one.");
  if (c.match.lost.status !== "ready_for_handover" || c.match.found.status !== "ready_for_handover") throw new AppError("This item is not ready for handover yet.");
  if (!(await bcrypt.compare(otp, c.handover_otp_hash))) throw new AppError("That code is not correct.");
  await prisma.$transaction(async (tx) => {
    await tx.connectionRequest.update({
      where: { id: c.id },
      data: { lost_confirmed: true, found_confirmed: true, handover_otp_hash: null, handover_otp_expires_at: null },
    });
    for (const r of [c.match.lost, c.match.found]) {
      await transition(tx, await fresh(tx, r.id), "recovered", userId, "Handover confirmed with OTP");
      await notify(tx, r.user_id, "recovered", "Item handed over", r.report_number, `/reports/${r.id}`);
    }
    await tx.itemMatch.updateMany({
      where: { status: "suggested", OR: [{ lost_report_id: { in: [c.match.lost.id, c.match.found.id] } }, { found_report_id: { in: [c.match.lost.id, c.match.found.id] } }] },
      data: { status: "dismissed" },
    });
  });
}

export async function dismissMatch(userId: string, matchId: string) {
  await prisma.itemMatch.updateMany({ where: { id: matchId, status: "suggested", OR: [{ lost: { user_id: userId } }, { found: { user_id: userId } }] }, data: { status: "dismissed" } });
}
export const blockUser = (userId: string, target: string) => {
  if (userId === target) throw new AppError("You cannot block yourself.");
  return prisma.userBlock.upsert({ where: { blocker_id_blocked_id: { blocker_id: userId, blocked_id: target } }, create: { blocker_id: userId, blocked_id: target }, update: {} });
};
export const fileModerationReport = (userId: string, target_type: string, target_id: string, reason: string) =>
  prisma.moderationReport.create({ data: { reporter_id: userId, target_type, target_id, reason } });

// ---------- Messaging ----------
export async function sendMessage(userId: string, conversationId: string, body: string) {
  const conv = await prisma.conversation.findUnique({ where: { id: conversationId }, include: { connection: { select: { status: true } } } });
  const mine = conv ? await prisma.conversationParticipant.findUnique({ where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } } }) : null;
  if (!conv || !mine || (conv.connection && !["pending", "accepted"].includes(conv.connection.status))) throw new AppError("Conversation not found");
  const others = await prisma.conversationParticipant.findMany({ where: { conversation_id: conversationId, user_id: { not: userId } } });
  for (const o of others) if (await isBlocked(userId, o.user_id)) throw new AppError("You cannot message this person.");
  await prisma.$transaction(async (tx) => {
    await tx.message.create({ data: { conversation_id: conversationId, sender_id: userId, body } });
    for (const o of others) await notify(tx, o.user_id, "message", "New message", body.slice(0, 80), `/messages/${conversationId}`);
  });
}
export async function listMessages(userId: string, conversationId: string, after?: Date) {
  const mine = await prisma.conversationParticipant.findUnique({ where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } } });
  if (!mine) return null;
  return prisma.message.findMany({ where: { conversation_id: conversationId, ...(after ? { created_at: { gt: after } } : {}) }, orderBy: { created_at: "asc" }, take: 500, select: { id: true, sender_id: true, body: true, created_at: true } });
}

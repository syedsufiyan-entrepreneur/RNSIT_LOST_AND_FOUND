"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/session";
import { run, AppError, type Result } from "@/lib/errors";
import { reportSchema, profileSchema, messageSchema, uuid, reasonSchema, type ReportInput } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import * as svc from "@/lib/services/workflow";

/** Active, verified user for the current request, or a redirect to login. */
async function me() {
  const s = await readSession();
  const user = s ? await prisma.user.findUnique({ where: { id: s.userId } }) : null;
  if (!user || user.status !== "active" || !user.email_verified_at || !user.email.endsWith("@rnsit.ac.in")) redirect("/login");
  return user;
}
const refresh = () => { ["/dashboard", "/my-reports", "/messages", "/matches"].forEach((p) => revalidatePath(p)); }
const needId = (id: string) => { if (!uuid.safeParse(id).success) throw new AppError("Invalid id"); };

export async function createReport(input: ReportInput): Promise<Result> {
  const u = await me();
  if (!await rateLimit(`report:${u.id}`, 10, 3600_000)) return { error: "You are submitting too quickly. Try again later." };
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const res = await run(() => svc.createReport(u.id, parsed.data));
  refresh(); return res;
}
export async function requestConnection(matchId: string, message?: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(matchId); return svc.requestConnection(u.id, matchId, message); }); refresh(); if (r.id) redirect(`/messages/${r.id}`); return r; }
export async function claimFoundReport(foundReportId: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(foundReportId); return svc.claimFoundReport(u.id, foundReportId); }); refresh(); if (r.id) redirect(`/messages/${r.id}`); return r; }
export async function autoSendClaimRequest(foundReportId: string): Promise<{ conversationId: string; error?: string; isNewConversation: boolean }> {
  const session = await readSession();
  if (!session) return { conversationId: "", error: "Not signed in", isNewConversation: false };
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return { conversationId: "", error: "User not found", isNewConversation: false };
  const report = await prisma.itemReport.findUnique({ where: { id: foundReportId }, select: { id: true, type: true, user_id: true, report_number: true, item_name: true } });
  if (!report) return { conversationId: "", error: "Report not found", isNewConversation: false };
  if (report.user_id === user.id) return { conversationId: "", error: "This is your own report – you cannot message yourself", isNewConversation: false };

  // Find an existing conversation for this report between these two participants, otherwise create one linked to the report.
  const existing = await prisma.conversation.findFirst({
    where: {
      report_id: foundReportId,
      AND: [
        { participants: { some: { user_id: user.id } } },
        { participants: { some: { user_id: report.user_id } } },
      ],
    },
  });
  const wasNew = !existing;
  const conversation = existing ?? await prisma.conversation.create({ data: { report_id: foundReportId } });
  // Make sure both the current user and the report owner are participants.
  for (const uid of [user.id, report.user_id]) {
    const p = await prisma.conversationParticipant.findUnique({ where: { conversation_id_user_id: { conversation_id: conversation.id, user_id: uid } } });
    if (!p) await prisma.conversationParticipant.create({ data: { conversation_id: conversation.id, user_id: uid } });
  }

  // Send the claim request message only once per report.
  const existingMessage = await prisma.message.findFirst({
    where: { conversation_id: conversation.id, body: { contains: `Claim request for ${report.report_number}` } },
  });
  if (!existingMessage) {
    const firstMessageBody = report.type === "found"
      ? `Hi, I think this item is mine. (Claim request for ${report.report_number} – ${report.item_name})`
      : `Hi, I found this item. (Claim request for ${report.report_number} – ${report.item_name})`;
    await prisma.message.create({ data: { conversation_id: conversation.id, sender_id: user.id, body: firstMessageBody } });
    try {
      await prisma.notification.create({
        data: {
          user_id: report.user_id,
          type: "claim_request",
          title: "New claim request",
          body: `Someone claimed your report ${report.report_number} (${report.item_name})`,
          link: `/messages/${conversation.id}`,
        },
      });
    } catch (e) {
      console.error("Failed to create claim request notification", e);
    }
  }

  revalidatePath("/messages");
  return { conversationId: conversation.id, error: undefined, isNewConversation: wasNew };
}
export async function respondConnection(id: string, accept: boolean): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); return svc.respondConnection(u.id, id, accept); }); refresh(); if (r.id) redirect(`/messages/${r.id}`); return r; }
export async function setHandoverStage(id: string, stage: "verification" | "ready_for_handover"): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); if (!["verification", "ready_for_handover"].includes(stage)) throw new AppError("Invalid stage"); await svc.setHandoverStage(u.id, id, stage); }); refresh(); return r; }
export async function createHandoverOtp(requestId: string): Promise<{ error?: string; code?: string }> { const u = await me(); try { needId(requestId); const code = await svc.createHandoverOtp(u.id, requestId); refresh(); return { code }; } catch (e) { if (e instanceof AppError) return { error: e.message }; console.error(e); return { error: "Something went wrong. Please try again." }; } }
export async function confirmHandoverOtp(requestId: string, otp: string): Promise<{ error?: string }> { const u = await me(); try { needId(requestId); await svc.confirmHandoverOtp(u.id, requestId, otp); refresh(); return {}; } catch (e) { if (e instanceof AppError) return { error: e.message }; console.error(e); return { error: "Something went wrong. Please try again." }; } }
export async function confirmRecovery(id: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); await svc.confirmRecovery(u.id, id); }); refresh(); return r; }
export async function dismissMatch(id: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); await svc.dismissMatch(u.id, id); }); refresh(); return r; }
export async function blockUser(id: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); await svc.blockUser(u.id, id); }); refresh(); return r; }
export async function cancelReport(id: string, reason?: string): Promise<Result> { const u = await me(); const r = await run(async () => { needId(id); await svc.cancelReport(u.id, id, reason?.slice(0, 200)); }); refresh(); revalidatePath(`/reports/${id}`); return r; }
export async function reportContent(type: "report" | "user" | "conversation", id: string, reason: string): Promise<Result> {
  const u = await me(); const r = reasonSchema.safeParse(reason);
  if (!r.success || !uuid.safeParse(id).success || !["report", "user", "conversation"].includes(type)) return { error: "Please give a short reason (5+ characters)." };
  return run(async () => { await svc.fileModerationReport(u.id, type, id, r.data); });
}
export async function updateProfile(input: { full_name: string; department?: string; phone?: string }): Promise<Result> {
  const u = await me(); const p = profileSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0].message };
  await prisma.user.update({ where: { id: u.id }, data: { full_name: p.data.full_name, department: p.data.department ?? null, phone: p.data.phone ?? null } });
  revalidatePath("/profile"); return {};
}
export async function sendMessage(input: { conversation_id: string; body: string }): Promise<Result> {
  const u = await me(); const p = messageSchema.safeParse(input);
  if (!p.success) return { error: "Message must be 1–2000 characters." };
  if (!await rateLimit(`msg:${u.id}`, 30, 60_000)) return { error: "Slow down a little." };
  return run(() => svc.sendMessage(u.id, p.data.conversation_id, p.data.body));
}
export async function markRead(ids?: string[]): Promise<Result> {
  const u = await me();
  await prisma.notification.updateMany({ where: { user_id: u.id, read_at: null, ...(ids?.length ? { id: { in: ids } } : {}) }, data: { read_at: new Date() } });
  revalidatePath("/notifications"); return {};
}
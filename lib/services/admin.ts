import type { Moderation, ReportStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { transition, notify } from "@/lib/services/workflow";

async function assertAdmin(id: string) {
  const a = await prisma.user.findUnique({ where: { id } });
  if (!a || a.role !== "admin" || a.status !== "active") throw new AppError("Administrator only");
}
const log = (admin_id: string, action: string, entity_type: string, entity_id: string, reason: string) =>
  prisma.auditLog.create({ data: { admin_id, action, entity_type, entity_id, reason } });

export async function moderateReport(adminId: string, reportId: string, state: Moderation, reason: string) {
  await assertAdmin(adminId);
  await prisma.itemReport.update({ where: { id: reportId }, data: { moderation: state } });
  await log(adminId, `report.moderation.${state}`, "item_report", reportId, reason);
}
export async function adminSetStatus(adminId: string, reportId: string, status: "cancelled" | "rejected" | "closed", reason: string) {
  await assertAdmin(adminId);
  await prisma.$transaction(async (tx) => {
    const r = await tx.itemReport.findUniqueOrThrow({ where: { id: reportId } });
    await transition(tx, r, status as ReportStatus, adminId, `Admin: ${reason}`);
    await tx.auditLog.create({ data: { admin_id: adminId, action: `report.status.${status}`, entity_type: "item_report", entity_id: reportId, reason } });
  });
}
export async function setAccountStatus(adminId: string, userId: string, status: "active" | "suspended", reason: string) {
  await assertAdmin(adminId);
  if (userId === adminId) throw new AppError("You cannot change your own account status.");
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) throw new AppError("User not found");
  if (u.role === "admin") throw new AppError("Administrator accounts cannot be suspended here.");
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status } });
    await tx.auditLog.create({ data: { admin_id: adminId, action: `user.${status}`, entity_type: "user", entity_id: userId, reason } });
    await notify(tx, userId, "account", `Account ${status}`, reason, "/profile");
  });
}
export async function resolveModeration(adminId: string, id: string, status: "resolved" | "dismissed", reason: string) {
  await assertAdmin(adminId);
  await prisma.moderationReport.update({ where: { id }, data: { status, resolved_by: adminId, resolved_at: new Date() } });
  await log(adminId, `moderation.${status}`, "moderation_report", id, reason);
}

export async function analytics() {
  const ACTIVE: ReportStatus[] = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover"];
  const since = new Date(Date.now() - 29 * 86400000); since.setHours(0, 0, 0, 0);
  const [users, verified, lost, found, active, matches, pending, recovered, flagged, awaiting, openMod, resolvedRows, recent, byCat, byStatus] = await Promise.all([
    prisma.user.count(), prisma.user.count({ where: { email_verified_at: { not: null } } }),
    prisma.itemReport.count({ where: { type: "lost" } }), prisma.itemReport.count({ where: { type: "found" } }),
    prisma.itemReport.count({ where: { status: { in: ACTIVE } } }), prisma.itemMatch.count(),
    prisma.connectionRequest.count({ where: { status: "pending" } }),
    prisma.itemReport.count({ where: { type: "lost", resolved_at: { not: null } } }),
    prisma.itemReport.count({ where: { moderation: "flagged" } }), prisma.itemReport.count({ where: { moderation: "pending" } }),
    prisma.moderationReport.count({ where: { status: "open" } }),
    prisma.itemReport.findMany({ where: { resolved_at: { not: null } }, select: { created_at: true, resolved_at: true } }),
    prisma.itemReport.findMany({ where: { created_at: { gte: since } }, select: { created_at: true, type: true } }),
    prisma.itemReport.groupBy({ by: ["category"], _count: { _all: true }, orderBy: { _count: { category: "desc" } } }),
    prisma.itemReport.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const avg = resolvedRows.length ? Math.round((resolvedRows.reduce((s, r) => s + (r.resolved_at!.getTime() - r.created_at.getTime()), 0) / resolvedRows.length / 86400000) * 10) / 10 : null;
  const by_day = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000); const key = d.toDateString();
    const day = recent.filter((r) => r.created_at.toDateString() === key);
    return { day: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }), lost: day.filter((r) => r.type === "lost").length, found: day.filter((r) => r.type === "found").length };
  });
  return {
    users, verified_users: verified, lost, found, active, matches, pending_requests: pending, recovered, flagged, awaiting_moderation: awaiting, open_moderation_reports: openMod,
    recovery_rate: lost ? Math.round((1000 * recovered) / lost) / 10 : null, avg_days_to_recovery: avg, by_day,
    by_category: byCat.map((c) => ({ name: c.category, value: c._count._all })), by_status: byStatus.map((s) => ({ name: s.status, value: s._count._all })).sort((a, b) => b.value - a.value),
  };
}

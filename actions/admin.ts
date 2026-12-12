"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { run, AppError, type Result } from "@/lib/errors";
import { reasonSchema, uuid } from "@/lib/validation";
import * as admin from "@/lib/services/admin";

async function go(id: string, reason: string | undefined, fn: (adminId: string, reason: string) => Promise<void>): Promise<Result> {
  const a = await requireAdmin();   // server-side check on every call; services re-check the role
  const r = reasonSchema.safeParse(reason ?? "");
  if (!uuid.safeParse(id).success) return { error: "Invalid id" };
  if (!r.success) return { error: "A reason of at least 5 characters is required." };
  const res = await run(async () => { await fn(a.id, r.data); });
  revalidatePath("/admin", "layout"); return res;
}
export const moderateReport = async (id: string, state: "approved" | "pending" | "flagged" | "removed", reason: string) => go(id, reason, (a, r) => { if (!["approved", "pending", "flagged", "removed"].includes(state)) throw new AppError("Invalid state"); return admin.moderateReport(a, id, state, r); });
export const adminSetStatus = async (id: string, status: "cancelled" | "rejected" | "closed", reason: string) => go(id, reason, (a, r) => admin.adminSetStatus(a, id, status, r));
export const setAccountStatus = async (id: string, status: "active" | "suspended", reason: string) => go(id, reason, (a, r) => admin.setAccountStatus(a, id, status, r));
export const resolveModeration = async (id: string, status: "resolved" | "dismissed", reason: string) => go(id, reason, (a, r) => admin.resolveModeration(a, id, status, r));

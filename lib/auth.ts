import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/session";
import { ADMIN_REQUIRE_MFA } from "@/lib/constants";

export type SessionUser = User;
/** Plain fields safe to hand to a client component / public header. */
export type PublicUser = { full_name: string; user_code: string };

/**
 * Signed-in user for public chrome (home, search, auth pages) without a
 * redirect. Returns null for guests or stale/suspended sessions.
 */
export async function getPublicUser(): Promise<PublicUser | null> {
  try {
    const s = await readSession();
    if (!s) return null;
    const user = await prisma.user.findUnique({
      where: { id: s.userId },
      select: { full_name: true, user_code: true, email: true, status: true, email_verified_at: true },
    });
    if (!user || user.status !== "active" || !user.email_verified_at || !user.email.endsWith("@rnsit.ac.in")) return null;
    return { full_name: user.full_name, user_code: user.user_code };
  } catch {
    return null;   // public pages must still render when the database is unavailable
  }
}

/** Server-side gate for every signed-in page. Re-reads the user from the database on each request. */
export async function requireUser(): Promise<SessionUser> {
  const s = await readSession();
  if (!s) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: s.userId } });
  if (!user) redirect("/auth/clear");
  if (!user.email_verified_at || !user.email.endsWith("@rnsit.ac.in")) redirect("/auth/clear?error=verify");
  if (user.status === "suspended") redirect("/auth/clear?error=suspended");
  return user;
}
export async function requireAdmin(opts: { skipMfa?: boolean } = {}): Promise<SessionUser> {
  const s = await readSession();
  if (!s) redirect("/admin/login");
  const user = await prisma.user.findUnique({ where: { id: s.userId } });
  if (!user || user.role !== "admin" || user.status !== "active" || !user.email_verified_at) redirect("/admin/login?error=forbidden");
  if (ADMIN_REQUIRE_MFA && !opts.skipMfa && !s.mfa) redirect("/admin/mfa");
  return user;
}
/** For API routes: returns the user or null (no redirects). */
export async function apiUser() {
  const s = await readSession();
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.userId } });
  return user && user.status === "active" && user.email_verified_at && user.email.endsWith("@rnsit.ac.in") ? user : null;
}

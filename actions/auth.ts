"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Prisma, type User } from "@prisma/client";
import { prisma } from "@/lib/db";
import { registerSchema, loginSchema, forgotSchema, resetSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { startSession, endSession } from "@/lib/session";
import { checkPassword, hashPassword, hashToken, newToken } from "@/lib/security";
import { mailConfigured, sendMail } from "@/lib/mail";
import { passwordResetEmail, verificationEmail } from "@/lib/email-templates";
import { safeNext } from "@/lib/auth-routes";

export type ActionState = { error?: string; ok?: string } | undefined;
const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const ip = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
const first = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Invalid input";
const GENERIC = "Incorrect email or password.";

async function sendVerification(userId: string, email: string, fullName?: string | null) {
  const t = newToken();
  await prisma.authToken.create({ data: { user_id: userId, type: "verify", token_hash: t.hash, expires_at: new Date(Date.now() + 24 * 3600_000) } });
  const mail = verificationEmail({ fullName, url: `${site()}/auth/verify?token=${t.raw}` });
  await sendMail({ to: email, ...mail });
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!await rateLimit(`signup:${await ip()}`, 40, 600_000)) return { error: "Too many attempts. Try again in a few minutes." };
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: first(parsed.error) };
  if (process.env.NODE_ENV === "production" && !mailConfigured()) return { error: "Email delivery is not configured, so accounts cannot be verified yet. Contact the administrator." };
  const { email, password, full_name } = parsed.data;
  const OK = { ok: "Almost done! Open the verification link we emailed to your @rnsit.ac.in address — it activates your account and signs you in automatically." };
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) { if (!existing.email_verified_at && await rateLimit(`resend:${email}`, 2, 3600_000)) await sendVerification(existing.id, email, existing.full_name); return OK; }   // never reveal that an account exists
    const password_hash = await hashPassword(password);
    const user = await prisma.$transaction(async (tx) => {
      const c = await tx.counter.upsert({ where: { key: "U" }, create: { key: "U", value: 1 }, update: { value: { increment: 1 } } });
      return tx.user.create({ data: { email, password_hash, full_name, user_code: `RNS-U-${String(c.value).padStart(5, "0")}` } });
    });
    await sendVerification(user.id, email, full_name);
    return OK;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return OK;
    console.error(e); return { error: "Could not create the account. Please try again." };
  }
}

async function authenticate(email: string, password: string, scope: string): Promise<{ user?: User; error?: string }> {
  if (!await rateLimit(`${scope}:${await ip()}:${email}`, scope === "admin" ? 5 : 8, 600_000)) return { error: "Too many attempts. Try again later." };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!(await checkPassword(password, user?.password_hash)) || !user) return { error: GENERIC };
  if (!user.email_verified_at) return { error: "Verify your email first (check your inbox for the link)." };
  if (user.status === "suspended") return { error: "This account is suspended. Contact the administrators." };
  return { user };
}

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: first(parsed.error) };
  const { user, error } = await authenticate(parsed.data.email, parsed.data.password, "login");
  if (!user) return { error };
  await startSession(user.id, false);
  redirect(safeNext(fd.get("next")));
}

export async function adminSignIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: first(parsed.error) };
  const { user } = await authenticate(parsed.data.email, parsed.data.password, "admin");
  if (!user || user.role !== "admin") return { error: GENERIC };
  await startSession(user.id, false);
  redirect("/admin");
}

export async function signOut() { await endSession(); redirect("/"); }

export async function forgotPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: first(parsed.error) };
  if (!await rateLimit(`forgot:${await ip()}`, 20, 600_000)) return { error: "Too many requests. Try again later." };
  if (process.env.NODE_ENV === "production" && !mailConfigured()) return { error: "Email delivery is not configured. Contact the administrator." };
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (user?.email_verified_at && user.status === "active") {
    const t = newToken();
    await prisma.authToken.create({ data: { user_id: user.id, type: "reset", token_hash: t.hash, expires_at: new Date(Date.now() + 3600_000) } });
    const mail = passwordResetEmail({ fullName: user.full_name, url: `${site()}/reset-password?token=${t.raw}` });
    await sendMail({ to: user.email, ...mail }).catch((e) => console.error("password reset email failed", e));
  }
  return { ok: "If that address is registered, a reset link is on its way." };
}

export async function resetPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: first(parsed.error) };
  const raw = String(fd.get("token") ?? "");
  const tok = raw ? await prisma.authToken.findUnique({ where: { token_hash: hashToken(raw) } }) : null;
  if (!tok || tok.type !== "reset" || tok.used_at || tok.expires_at < new Date()) return { error: "This reset link is invalid or has expired. Request a new one." };
  await prisma.$transaction([
    prisma.user.update({ where: { id: tok.user_id }, data: { password_hash: await hashPassword(parsed.data.password) } }),
    prisma.authToken.updateMany({ where: { user_id: tok.user_id, type: "reset", used_at: null }, data: { used_at: new Date() } }),
  ]);
  redirect("/login?reset=1");
}

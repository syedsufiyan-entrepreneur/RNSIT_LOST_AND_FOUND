"use server";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { startSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";

/** Returns a QR code for first-time setup, or {enrolled:true} if the admin already has an authenticator. */
export async function startMfa(): Promise<{ enrolled?: boolean; qr?: string; secret?: string; error?: string }> {
  const admin = await requireAdmin({ skipMfa: true });
  if (admin.mfa_enabled && admin.mfa_secret) return { enrolled: true };
  const secret = admin.mfa_secret ?? authenticator.generateSecret();
  if (!admin.mfa_secret) await prisma.user.update({ where: { id: admin.id }, data: { mfa_secret: secret } });
  return { qr: await QRCode.toDataURL(authenticator.keyuri(admin.email, "RNSIT Lost & Found", secret)), secret };
}
export async function verifyMfa(code: string): Promise<{ error?: string }> {
  const admin = await requireAdmin({ skipMfa: true });
  if (!await rateLimit(`mfa:${admin.id}`, 6, 300_000)) return { error: "Too many attempts. Wait a few minutes." };
  if (!admin.mfa_secret || !authenticator.check(code.replace(/\s/g, ""), admin.mfa_secret)) return { error: "Incorrect code." };
  if (!admin.mfa_enabled) await prisma.user.update({ where: { id: admin.id }, data: { mfa_enabled: true } });
  await startSession(admin.id, true);
  return {};
}

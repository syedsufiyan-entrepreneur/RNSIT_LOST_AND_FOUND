import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/security";
import { startSession } from "@/lib/session";
// Email-verification link: proves the person controls the @rnsit.ac.in inbox, then signs them in automatically.
export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const raw = searchParams.get("token") ?? "";
  const tok = raw ? await prisma.authToken.findUnique({ where: { token_hash: hashToken(raw) } }) : null;
  if (!tok || tok.type !== "verify" || tok.used_at || tok.expires_at < new Date()) return NextResponse.redirect(`${origin}/login?error=auth`);
  const [user] = await prisma.$transaction([
    prisma.user.update({ where: { id: tok.user_id }, data: { email_verified_at: new Date() } }),
    prisma.authToken.update({ where: { id: tok.id }, data: { used_at: new Date() } }),
  ]);
  if (user.status !== "active") return NextResponse.redirect(`${origin}/login?error=suspended`);
  await startSession(user.id, false);   // automatic sign-in after verification (admins still need MFA for /admin)
  return NextResponse.redirect(`${origin}/dashboard`);
}

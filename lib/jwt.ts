import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "rnsit_session";
/** Seven days, refreshed on activity during the final day (see middleware). */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionToken = { userId: string; mfa: boolean; expiresAt: number };

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET is missing or too short (needs 32+ characters). See .env.example.");
  return new TextEncoder().encode(s);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

export async function signToken(userId: string, mfa: boolean) {
  return new SignJWT({ mfa }).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("7d").sign(key());
}

export async function verifyToken(token?: string): Promise<SessionToken | null> {
  if (!token) return null;
  const k = key();
  try {
    const { payload } = await jwtVerify(token, k, { algorithms: ["HS256"] });
    return payload.sub && typeof payload.exp === "number"
      ? { userId: payload.sub, mfa: payload.mfa === true, expiresAt: payload.exp }
      : null;
  } catch { return null; }
}

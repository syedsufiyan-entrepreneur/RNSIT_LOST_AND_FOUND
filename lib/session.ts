import { cookies } from "next/headers";
import { COOKIE, signToken, verifyToken, sessionCookieOptions } from "@/lib/jwt";

export async function startSession(userId: string, mfa = false) {
  const store = await cookies();
  store.set(COOKIE, await signToken(userId, mfa), sessionCookieOptions());
}

export const endSession = async () => (await cookies()).delete(COOKIE);
export const readSession = async () => verifyToken((await cookies()).get(COOKIE)?.value);

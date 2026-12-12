import bcrypt from "bcryptjs";
import crypto from "crypto";
const DUMMY = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO5qZ5d0Yb5n0m1zQ8s7r8Gd4v1wS6a1e"; // for constant-ish time on unknown users
export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export const checkPassword = (p: string, hash?: string | null) => bcrypt.compare(p, hash ?? DUMMY).then((ok) => ok && !!hash);
export function newToken() {
  const raw = crypto.randomBytes(32).toString("hex");
  return { raw, hash: crypto.createHash("sha256").update(raw).digest("hex") };
}
export const hashToken = (raw: string) => crypto.createHash("sha256").update(raw).digest("hex");

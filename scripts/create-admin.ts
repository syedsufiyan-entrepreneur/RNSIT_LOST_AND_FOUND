// Usage:  npm run create-admin -- you@rnsit.ac.in "choose-a-strong-password" "Full Name"
// Runs on your own machine against your DATABASE_URL: this is the only way to create an administrator.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const [email, password, name] = process.argv.slice(2);
async function main() {
  if (!email || !password) throw new Error('Usage: npm run create-admin -- you@rnsit.ac.in "choose-a-strong-password" "Full Name"');
  const e = email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@rnsit\.ac\.in$/.test(e)) throw new Error("Administrator email must end with @rnsit.ac.in");
  if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) throw new Error("Password needs 10+ characters with upper-case, lower-case and a number");
  const db = new PrismaClient();
  const password_hash = await bcrypt.hash(password, 12);
  const existing = await db.user.findUnique({ where: { email: e } });
  const user = existing
    ? await db.user.update({ where: { email: e }, data: { role: "admin", status: "active", password_hash, email_verified_at: existing.email_verified_at ?? new Date() } })
    : await db.$transaction(async (tx) => {
        const c = await tx.counter.upsert({ where: { key: "U" }, create: { key: "U", value: 1 }, update: { value: { increment: 1 } } });
        return tx.user.create({ data: { email: e, password_hash, full_name: name || "Administrator", role: "admin", email_verified_at: new Date(), user_code: `RNS-U-${String(c.value).padStart(5, "0")}` } });
      });
  await db.auditLog.create({ data: { admin_id: user.id, action: "admin.provisioned", entity_type: "user", entity_id: user.id, reason: "Created via create-admin script" } });
  console.log(`Administrator ready: ${e}`);
  await db.$disconnect();
}
main().catch((err) => { console.error(err.message); process.exit(1); });

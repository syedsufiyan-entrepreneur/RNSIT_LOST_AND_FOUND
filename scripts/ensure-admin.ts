/**
 * Create or update ONLY the administrator, without deleting anything.
 *
 * Usage:  npx tsx scripts/ensure-admin.ts
 *
 * Reads credentials from .env (never from source):
 *   ADMIN_EMAIL="you@rnsit.ac.in"
 *   ADMIN_PASSWORD="choose-a-strong-password"
 *   ADMIN_NAME="Administrator"          # optional
 *
 * Safe for production and safe to run twice. It never runs the data reset.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

/** Minimal .env loader so the script also works outside the Next.js runtime. */
function loadEnv(file: string) {
  const p = path.join(process.cwd(), file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}
loadEnv(".env");
loadEnv(".env.local");

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
const name = (process.env.ADMIN_NAME ?? "Administrator").trim() || "Administrator";

function fail(message: string): never {
  console.error(`\nERROR: ${message}\n`);
  process.exit(1);
}

if (!process.env.DATABASE_URL) fail("DATABASE_URL is not set. Add it to .env (or Vercel env) first.");
if (!email) fail("ADMIN_EMAIL is not set.");
if (!/^[a-z0-9._%+-]+@rnsit\.ac\.in$/.test(email)) fail("ADMIN_EMAIL must be a valid @rnsit.ac.in address.");
if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
  fail("ADMIN_PASSWORD must be 10+ characters with upper-case, lower-case and a number.");
}

const prisma = new PrismaClient();

function target() {
  try {
    const u = new URL(process.env.DATABASE_URL as string);
    return `${u.hostname}/${u.pathname.replace(/^\//, "")}`;
  } catch {
    return "(unparseable DATABASE_URL)";
  }
}

async function main() {
  console.log(`\nDatabase: ${target()}`);
  const password_hash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  const admin = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          role: "admin",
          status: "active",
          password_hash,
          email_verified_at: existing.email_verified_at ?? new Date(),
          full_name: existing.full_name.trim() || name,
        },
      })
    : await prisma.$transaction(async (tx) => {
        const counter = await tx.counter.upsert({
          where: { key: "U" },
          create: { key: "U", value: 1 },
          update: { value: { increment: 1 } },
        });
        return tx.user.create({
          data: {
            email,
            password_hash,
            full_name: name,
            role: "admin",
            status: "active",
            email_verified_at: new Date(),
            user_code: `RNS-U-${String(counter.value).padStart(5, "0")}`,
          },
        });
      });

  await prisma.auditLog.create({
    data: {
      admin_id: admin.id,
      action: "admin.provisioned",
      entity_type: "user",
      entity_id: admin.id,
      reason: existing ? "Updated via ensure-admin script" : "Created via ensure-admin script",
    },
  });

  console.log(`\n${existing ? "Updated" : "Created"} administrator:`);
  console.log(`  ${admin.email}  [${admin.role}]  ${admin.user_code}`);
  console.log("\nPassword set from ADMIN_PASSWORD (not printed).");

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("\nAdmin setup failed:", err.message);
  await prisma.$disconnect();
  process.exit(1);
});

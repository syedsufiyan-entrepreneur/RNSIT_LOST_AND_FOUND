/**
 * Factory-reset the application data, leaving exactly one administrator.
 *
 * Usage:  npx tsx scripts/reset-db.ts
 *
 * Reads the administrator from .env so no credentials live in source:
 *   ADMIN_EMAIL="you@rnsit.ac.in"
 *   ADMIN_PASSWORD="choose-a-strong-password"
 *   ADMIN_NAME="Administrator"          # optional, used only when creating
 *
 * Deletes every row from every application table (schema untouched), then
 * creates or updates the admin with a bcrypt hash identical to the login code.
 * Safe to run repeatedly: the second run deletes 0 rows and re-applies the admin.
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

if (!process.env.DATABASE_URL) fail("DATABASE_URL is not set. Add it to .env first.");
if (!email) fail("ADMIN_EMAIL is not set in .env.");
if (!/^[a-z0-9._%+-]+@rnsit\.ac\.in$/.test(email)) fail("ADMIN_EMAIL must be a valid @rnsit.ac.in address.");
if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
  fail("ADMIN_PASSWORD must be 10+ characters with upper-case, lower-case and a number.");
}

const prisma = new PrismaClient();

/** Host and database name only — never the password. */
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
  console.log(`Admin:    ${email}`);

  const password_hash = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });

      // Children first, parents last, so foreign keys never block the wipe.
      const wipe: [string, () => Promise<{ count: number }>][] = [
        ["Message", () => tx.message.deleteMany({})],
        ["ConversationParticipant", () => tx.conversationParticipant.deleteMany({})],
        ["Conversation", () => tx.conversation.deleteMany({})],
        ["ConnectionRequest", () => tx.connectionRequest.deleteMany({})],
        ["ItemMatch", () => tx.itemMatch.deleteMany({})],
        ["ReportStatusHistory", () => tx.reportStatusHistory.deleteMany({})],
        ["ReportPrivate", () => tx.reportPrivate.deleteMany({})],
        ["ItemReport", () => tx.itemReport.deleteMany({})],
        ["ImageFile", () => tx.imageFile.deleteMany({})],
        ["AuthToken", () => tx.authToken.deleteMany({})],
        ["UserBlock", () => tx.userBlock.deleteMany({})],
        ["Notification", () => tx.notification.deleteMany({})],
        ["ModerationReport", () => tx.moderationReport.deleteMany({})],
        ["AuditLog", () => tx.auditLog.deleteMany({})],
      ];

      const counts: Record<string, number> = {};
      for (const [label, run] of wipe) counts[label] = (await run()).count;

      const usersDeleted = (
        await tx.user.deleteMany({ where: existing ? { id: { not: existing.id } } : {} })
      ).count;

      let admin;
      if (existing) {
        admin = await tx.user.update({
          where: { id: existing.id },
          data: {
            role: "admin",
            status: "active",
            password_hash,
            email_verified_at: existing.email_verified_at ?? new Date(),
            full_name: existing.full_name.trim() || name,
          },
        });

        // Keep the user-number counter ahead of the kept admin's code.
        const suffix = Number(existing.user_code.match(/^RNS-U-(\d+)$/)?.[1] ?? 0);
        const current = await tx.counter.findUnique({ where: { key: "U" } });
        if (suffix > (current?.value ?? 0)) {
          await tx.counter.upsert({
            where: { key: "U" },
            create: { key: "U", value: suffix },
            update: { value: suffix },
          });
        }
      } else {
        const counter = await tx.counter.upsert({
          where: { key: "U" },
          create: { key: "U", value: 1 },
          update: { value: { increment: 1 } },
        });
        admin = await tx.user.create({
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
      }

      return { counts, usersDeleted, adminId: admin.id };
    },
    { timeout: 120_000, maxWait: 15_000 },
  );

  console.log("\nROWS DELETED PER TABLE");
  for (const [label, count] of Object.entries(result.counts)) {
    console.log(`  ${label.padEnd(26)} ${count}`);
  }
  console.log(`  ${"User (non-admin)".padEnd(26)} ${result.usersDeleted}`);

  const users = await prisma.user.findMany({
    select: { email: true, role: true },
    orderBy: { email: "asc" },
  });

  console.log(`\nREMAINING USERS (${users.length})`);
  for (const user of users) console.log(`  ${user.email}  [${user.role}]`);

  if (users.length !== 1 || users[0].email !== email || users[0].role !== "admin") {
    await prisma.$disconnect();
    fail("Verification failed: expected exactly one admin user and no other accounts.");
  }

  console.log("\nDone. The admin password was set from ADMIN_PASSWORD (not printed).");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("\nReset failed:", err.message);
  await prisma.$disconnect();
  process.exit(1);
});

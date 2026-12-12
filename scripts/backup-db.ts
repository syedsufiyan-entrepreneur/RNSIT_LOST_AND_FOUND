/**
 * Full logical backup of every table in the database pointed to by DATABASE_URL.
 *
 * Usage:  npx tsx scripts/backup-db.ts
 *
 * Writes backups/neondb-<timestamp>.json next to the project. Binary columns
 * (ImageFile.data) are stored as base64 so the file is ordinary JSON.
 * Nothing is deleted or modified.
 */
import { PrismaClient } from "@prisma/client";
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

const prisma = new PrismaClient();

/** Tables in dependency order (parents first), mirroring prisma/schema.prisma. */
const MODELS = [
  "counter",
  "user",
  "authToken",
  "imageFile",
  "itemReport",
  "reportPrivate",
  "reportStatusHistory",
  "itemMatch",
  "connectionRequest",
  "conversation",
  "conversationParticipant",
  "message",
  "userBlock",
  "notification",
  "moderationReport",
  "auditLog",
] as const;

/** Buffer.toJSON() runs before the replacer, so detect its {type,data} shape. */
function replacer(_key: string, value: unknown) {
  const v = value as { type?: string; data?: number[] } | null;
  if (v && v.type === "Buffer" && Array.isArray(v.data)) {
    return { $bytes_base64: Buffer.from(v.data).toString("base64") };
  }
  return value;
}

function target() {
  const raw = process.env.DATABASE_URL ?? "";
  try {
    const u = new URL(raw);
    return `${u.hostname}/${u.pathname.replace(/^\//, "")}`;
  } catch {
    return "(DATABASE_URL not a valid URL)";
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (.env missing or empty)");

  console.log(`Backing up: ${target()}`);
  const snapshot: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};

  for (const model of MODELS) {
    const rows = await (prisma as unknown as Record<string, { findMany: () => Promise<unknown[]> }>)[model].findMany();
    snapshot[model] = rows;
    counts[model] = rows.length;
  }

  const dir = path.join(process.cwd(), "backups");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `neondb-${stamp}.json`);

  const payload = {
    createdAt: new Date().toISOString(),
    database: target(),
    note: "Binary values are stored as { $bytes_base64 }. Dates are ISO strings.",
    tables: snapshot,
  };
  fs.writeFileSync(file, JSON.stringify(payload, replacer, 2));

  console.log("\nROWS EXPORTED");
  for (const model of MODELS) console.log(`  ${model.padEnd(26)} ${counts[model]}`);
  const bytes = fs.statSync(file).size;
  console.log(`\nBackup written: ${file}`);
  console.log(`Size: ${(bytes / 1024).toFixed(1)} KB`);

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Backup failed:", err.message);
  await prisma.$disconnect();
  process.exit(1);
});

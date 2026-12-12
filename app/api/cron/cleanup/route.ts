import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { deleteImageBlobs } from "@/lib/image-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const DAYS = (n: number) => new Date(Date.now() - n * 86400000);
const num = (v: string | undefined, d: number) => (Number(v) > 0 ? Number(v) : d);

/** Constant-time check so the cron secret cannot be guessed by response timing. */
function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;   // fail closed: an unset secret disables the job
  const received = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Daily housekeeping (see vercel.json). Vercel sends `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return new NextResponse("Unauthorized", { status: 401 });

  const AUTO_CLOSE_DAYS = num(process.env.AUTO_CLOSE_DAYS, 90);          // unmatched reports older than this are closed
  const IMAGE_KEEP_DAYS = num(process.env.IMAGE_KEEP_DAYS, 180);         // photos of finished reports are dropped after this
  const NOTIFICATION_KEEP_DAYS = num(process.env.NOTIFICATION_KEEP_DAYS, 90);
  const out: Record<string, number> = {};

  // 1. expired / used sign-in tokens
  out.tokens = (await prisma.authToken.deleteMany({ where: { OR: [{ expires_at: { lt: DAYS(7) } }, { used_at: { lt: DAYS(7) } }] } })).count;

  // 2. read notifications past retention
  out.notifications = (await prisma.notification.deleteMany({ where: { read_at: { lt: DAYS(NOTIFICATION_KEEP_DAYS) } } })).count;

  // 3. auto-close stale unmatched reports (searching -> closed is a valid transition), with history + a notice to the owner
  const stale = await prisma.itemReport.findMany({ where: { status: "searching", created_at: { lt: DAYS(AUTO_CLOSE_DAYS) } }, select: { id: true, user_id: true, report_number: true }, take: 200 });
  if (stale.length) {
    const ids = stale.map((r) => r.id);
    await prisma.$transaction([
      prisma.itemReport.updateMany({ where: { id: { in: ids }, status: "searching" }, data: { status: "closed" } }),
      prisma.itemMatch.updateMany({ where: { status: "suggested", OR: [{ lost_report_id: { in: ids } }, { found_report_id: { in: ids } }] }, data: { status: "dismissed" } }),
      prisma.reportStatusHistory.createMany({ data: stale.map((r) => ({ report_id: r.id, from_status: "searching" as const, to_status: "closed" as const, reason: `Auto-closed after ${AUTO_CLOSE_DAYS} days without a match` })) }),
      prisma.notification.createMany({ data: stale.map((r) => ({ user_id: r.user_id, type: "status_change", title: `Report ${r.report_number} closed`, body: `No match was found in ${AUTO_CLOSE_DAYS} days. You can file a new report any time.`, link: `/reports/${r.id}` })) }),
    ]);
  }
  out.autoClosed = stale.length;

  // 4. drop photos of finished reports, then delete photos nothing refers to (also catches uploads whose report was never submitted)
  out.imagesDetached = await prisma.$executeRaw`UPDATE "ItemReport" SET image_path = NULL WHERE image_path IS NOT NULL AND status IN ('recovered','closed','cancelled','rejected') AND updated_at < ${DAYS(IMAGE_KEEP_DAYS)}`;
  // Bounded so a large backlog never runs past the 60 s cron limit; leftovers are cleaned on the next run.
  const orphanIds = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "ImageFile" WHERE created_at < ${DAYS(1)} AND id::text NOT IN (SELECT image_path FROM "ItemReport" WHERE image_path IS NOT NULL) LIMIT 500`;
  const orphans = orphanIds.length
    ? await prisma.imageFile.findMany({ where: { id: { in: orphanIds.map((o) => o.id) } }, select: { id: true, url: true } })
    : [];
  await deleteImageBlobs(orphans.flatMap((o) => (o.url ? [o.url] : [])));   // Blob first: a row must never outlive its file
  out.imagesDeleted = orphans.length
    ? (await prisma.imageFile.deleteMany({ where: { id: { in: orphans.map((o) => o.id) } } })).count
    : 0;

  return NextResponse.json({ ok: true, ...out });
}

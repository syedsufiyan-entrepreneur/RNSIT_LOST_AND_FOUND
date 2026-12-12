import { get } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { uuid } from "@/lib/validation";

export const runtime = "nodejs";

const HEADERS = {
  "Cache-Control": "private, max-age=86400",
  "X-Content-Type-Options": "nosniff",
};
const PUBLIC_REPORT_STATUSES = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover"] as const;

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) return new Response("Not found", { status: 404 });

  // Photos attached to a publicly visible listing may be shown to guests browsing
  // search results. Every other image still requires a signed-in session.
  const publicImage = await prisma.itemReport.findFirst({
    where: { image_path: id, status: { in: [...PUBLIC_REPORT_STATUSES] }, moderation: { in: ["pending", "approved"] } },
    select: { id: true },
  });
  if (!publicImage && !(await apiUser())) return new Response("Unauthorized", { status: 401 });

  const img = await prisma.imageFile.findUnique({ where: { id }, select: { mime: true, data: true, url: true } });
  if (!img) return new Response("Not found", { status: 404 });

  // Blob-backed photos stay private: the browser never sees the storage URL, only this session-gated route.
  if (img.url) {
    const blob = await get(img.url, { access: "private" });
    if (!blob || blob.statusCode !== 200) return new Response("Not found", { status: 404 });
    return new Response(blob.stream, { headers: { ...HEADERS, "Content-Type": img.mime } });
  }

  if (!img.data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), { headers: { ...HEADERS, "Content-Type": img.mime } });
}

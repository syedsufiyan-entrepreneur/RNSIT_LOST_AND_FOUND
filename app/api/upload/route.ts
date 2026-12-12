import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { sniffImageMime } from "@/lib/image-signature";
import { MAX_IMAGE_BYTES } from "@/lib/validation";
import { blobConfigured, deleteImageBlobs, storeImageBlob } from "@/lib/image-storage";

export const runtime = "nodejs";

const MAX = MAX_IMAGE_BYTES;   // 2 MB hard ceiling; the browser normally shrinks photos to ~300 KB first

export async function POST(req: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!await rateLimit(`upload:${user.id}`, 10, 3600_000)) return NextResponse.json({ error: "Too many uploads" }, { status: 429 });

  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Image is too large. Try a different photo." }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffImageMime(bytes);
  if (!mime) return NextResponse.json({ error: "Use a JPG, PNG or WebP image" }, { status: 415 });

  if (blobConfigured()) {
    const blob = await storeImageBlob(user.id, bytes, mime);
    try {
      const img = await prisma.imageFile.create({ data: { user_id: user.id, mime, size: bytes.length, url: blob.url }, select: { id: true } });
      return NextResponse.json({ id: img.id });
    } catch (e) {
      await deleteImageBlobs([blob.url]).catch(() => {});   // never leave a Blob behind without its row
      throw e;
    }
  }

  // Local development without a Blob store: keep the photo inline in Postgres.
  const img = await prisma.imageFile.create({ data: { user_id: user.id, mime, size: bytes.length, data: bytes }, select: { id: true } });
  return NextResponse.json({ id: img.id });
}

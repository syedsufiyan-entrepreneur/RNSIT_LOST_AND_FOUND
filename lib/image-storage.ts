import { randomUUID } from "node:crypto";
import { del, get, put } from "@vercel/blob";

/**
 * Vercel Blob is used when the project has a Blob store connected. On Vercel that
 * means BLOB_STORE_ID + VERCEL_OIDC_TOKEN (rotating credentials); locally it means
 * a BLOB_READ_WRITE_TOKEN pulled with `vercel env pull`.
 */
export const blobConfigured = () =>
  !!process.env.BLOB_READ_WRITE_TOKEN ||
  (!!process.env.BLOB_STORE_ID && !!process.env.VERCEL_OIDC_TOKEN);

const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Uploads one photo to private Blob storage and returns its URL. */
export async function storeImageBlob(userId: string, bytes: Buffer, mime: string) {
  const pathname = `reports/${userId}/${randomUUID()}.${EXTENSION[mime] ?? "bin"}`;
  const blob = await put(pathname, bytes, {
    access: "private",
    contentType: mime,
    addRandomSuffix: false,
  });
  return { url: blob.url, pathname: blob.pathname };
}

/** Loads the bytes of an image, whether it lives in Blob storage or inline in Postgres. */
export async function readImageBytes(image: { data: Uint8Array | null; url: string | null }): Promise<Buffer | null> {
  if (image.data) return Buffer.from(image.data);
  if (!image.url) return null;
  const result = await get(image.url, { access: "private" });
  if (!result || result.statusCode !== 200) return null;
  return Buffer.from(await new Response(result.stream).arrayBuffer());
}

/** Deletes Blob objects in batches. Missing blobs are ignored by the SDK. */
export async function deleteImageBlobs(urls: string[]): Promise<number> {
  const unique = [...new Set(urls.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 100) await del(unique.slice(i, i + 100));
  return unique.length;
}

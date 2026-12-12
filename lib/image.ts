// Browser-only: shrinks a photo before upload so each image costs ~150-300 KB of database/storage instead of 2+ MB.
const MAX_SIDE = 1280;          // longest edge in pixels
const TARGET_BYTES = 300 * 1024;

const toBlob = (c: HTMLCanvasElement, q: number) => new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", q));

export async function compressImage(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });   // respects phone rotation
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);   // PNG transparency -> white, not black
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  let blob: Blob | null = null;
  for (const q of [0.75, 0.65, 0.55, 0.45]) { blob = await toBlob(canvas, q); if (blob && blob.size <= TARGET_BYTES) break; }
  if (!blob) throw new Error("encode failed");
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

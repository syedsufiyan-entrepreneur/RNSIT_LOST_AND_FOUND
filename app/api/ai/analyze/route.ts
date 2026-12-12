import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { sniffImageMime } from "@/lib/image-signature";
import { aiConfigured, analyzePhoto } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX = 1024 * 1024;   // the browser shrinks the photo to ~300 KB before sending it

export async function POST(req: Request) {
  if (!aiConfigured()) return NextResponse.json({ error: "AI photo analysis is not set up on this server." }, { status: 503 });

  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // Keep third-party API costs predictable (per user, per hour).
  if (!await rateLimit(`ai:${user.id}`, 20, 3600_000)) return NextResponse.json({ error: "Too many photo analyses. Try again later." }, { status: 429 });

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX + 16_384) return NextResponse.json({ error: "Image is too large. Try a different photo." }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No photo received." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Image is too large. Try a different photo." }, { status: 413 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffImageMime(bytes);
  if (!mime) return NextResponse.json({ error: "Use a JPG, PNG or WebP image" }, { status: 415 });

  try {
    const analysis = await analyzePhoto(bytes, mime);
    return NextResponse.json(analysis, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof Error) {
      const msg = e.message;
      if (
        msg === "AI photo analysis is not configured on this server." ||
        msg.startsWith("Invalid or missing") ||
        msg.startsWith("Unsupported") ||
        msg.startsWith("AI analysis is busy")
      ) {
        return NextResponse.json({ error: msg }, { status: 502 });
      }
    }
    console.error("AI analyze route failed", e);
    return NextResponse.json({ error: "Photo analysis failed. Please try again." }, { status: 500 });
  }
}

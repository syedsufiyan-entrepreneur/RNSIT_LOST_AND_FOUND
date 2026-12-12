import { NextResponse } from "next/server";
import { endSession } from "@/lib/session";
// Clears the login cookie, then shows the login page (used when an account is suspended/unverified/deleted).
export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  await endSession();
  const e = searchParams.get("error");
  return NextResponse.redirect(`${origin}/login${e === "verify" || e === "suspended" ? `?error=${e}` : ""}`);
}

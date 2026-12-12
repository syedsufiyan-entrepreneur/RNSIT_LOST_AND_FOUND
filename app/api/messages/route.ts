import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { listMessages } from "@/lib/services/workflow";
import { uuid } from "@/lib/validation";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = new URL(req.url);
  const conv = url.searchParams.get("conversationId") ?? "";
  if (!uuid.safeParse(conv).success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const after = url.searchParams.get("after");
  const msgs = await listMessages(user.id, conv, after ? new Date(after) : undefined);
  if (!msgs) return NextResponse.json({ error: "Not found" }, { status: 404 });   // not a participant
  return NextResponse.json({ messages: msgs });
}

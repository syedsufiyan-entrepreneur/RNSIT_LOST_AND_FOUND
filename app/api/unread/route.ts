import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await apiUser();
  if (!user) return NextResponse.json({ count: 0 }, { status: 401 });
  return NextResponse.json({ count: await prisma.notification.count({ where: { user_id: user.id, read_at: null } }) });
}

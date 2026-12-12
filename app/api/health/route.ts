import { NextResponse } from "next/server";
import { getSystemStatus } from "@/lib/system-status";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Read-only readiness check for uptime monitors and post-deploy smoke tests.
 * Reports only which settings are present (never their values).
 * 200 = database reachable; 503 = database unreachable.
 */
export async function GET() {
  const status = await getSystemStatus();
  return NextResponse.json(
    {
      status: !status.ok ? "down" : status.ready ? "ok" : "degraded",
      ready: status.ready,
      checked_at: status.checked_at,
      environment: status.environment,
      database: status.database,
      missing: status.missing,
      checks: status.checks.map(({ id, label, ok, required, value }) => ({ id, label, ok, required, value })),
    },
    { status: status.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

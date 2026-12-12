import { prisma } from "@/lib/db";
import { ADMIN_REQUIRE_MFA } from "@/lib/constants";
import { blobConfigured } from "@/lib/image-storage";

/**
 * Deployment and feature configuration, reported without exposing any secret
 * value. Used by the public /api/health endpoint and the admin System page.
 */
export type SystemCheck = {
  id: string;
  label: string;
  ok: boolean;
  /** Whether production deployments are expected to configure this. */
  required: boolean;
  /** Safe, human-readable state. Never contains a secret. */
  value: string;
};

export type SystemEnvironment = {
  runtime: "Vercel" | "Local";
  node_env: string;
  region: string | null;
  site_url: string | null;
};

const set = (value?: string | null) => typeof value === "string" && value.trim().length > 0;

export function systemChecks(): SystemCheck[] {
  const production = process.env.NODE_ENV === "production";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const authSecret = process.env.AUTH_SECRET ?? "";
  const smtp = process.env.SMTP_HOST?.trim();
  const cronSecret = process.env.CRON_SECRET?.trim();
  const sharedLimiter = set(process.env.UPSTASH_REDIS_REST_URL) && set(process.env.UPSTASH_REDIS_REST_TOKEN);
  const siteOk = set(siteUrl) && (!production || /^https:\/\//i.test(siteUrl!));
  const aiEnabled =
    set(process.env.AI_API_KEY) ||
    set(process.env.OPENAI_API_KEY) ||
    (set(process.env.NEON_AI_GATEWAY_BASE_URL) && set(process.env.NEON_AI_GATEWAY_TOKEN));

  return [
    {
      id: "database",
      label: "Database",
      required: true,
      ok: set(process.env.DATABASE_URL),
      value: set(process.env.DATABASE_URL) ? "Connection string is set" : "DATABASE_URL is missing",
    },
    {
      id: "auth",
      label: "Session secret",
      required: true,
      ok: authSecret.length >= 32,
      value: authSecret.length >= 32 ? "Set (32+ characters)" : authSecret ? "Shorter than 32 characters" : "AUTH_SECRET is missing",
    },
    {
      id: "site-url",
      label: "Public site URL",
      required: true,
      ok: siteOk,
      value: set(siteUrl) ? siteUrl! : "NEXT_PUBLIC_SITE_URL is missing",
    },
    {
      id: "smtp",
      label: "Email (SMTP)",
      required: true,
      ok: set(smtp),
      value: set(smtp)
        ? `Configured via ${smtp}`
        : production
          ? "Not configured: registration and password reset are refused"
          : "Not configured: development emails are printed to the server log",
    },
    {
      id: "blob",
      label: "Image storage",
      required: true,
      ok: blobConfigured(),
      value: blobConfigured() ? "Private Vercel Blob store" : "Inline Postgres fallback (local development only)",
    },
    {
      id: "rate-limit",
      label: "Rate limiting",
      required: true,
      ok: sharedLimiter,
      value: sharedLimiter ? "Upstash shared sliding window" : "Per-instance memory (not shared between instances)",
    },
    {
      id: "cron",
      label: "Cleanup cron",
      required: true,
      ok: set(cronSecret),
      value: set(cronSecret) ? "CRON_SECRET is set" : "CRON_SECRET is missing: /api/cron/cleanup returns 401",
    },
    {
      id: "mfa",
      label: "Administrator MFA",
      required: false,
      ok: ADMIN_REQUIRE_MFA,
      value: ADMIN_REQUIRE_MFA ? "Required for administrator sign-in" : "Disabled by ADMIN_REQUIRE_MFA",
    },
    {
      id: "ai",
      label: "AI features",
      required: false,
      ok: aiEnabled,
      value: aiEnabled ? "Photo auto-fill / assistant language layer enabled" : "Disabled (optional)",
    },
  ];
}

export function environmentInfo(): SystemEnvironment {
  return {
    runtime: process.env.VERCEL ? "Vercel" : "Local",
    node_env: process.env.NODE_ENV ?? "development",
    region: process.env.VERCEL_REGION ?? null,
    site_url: process.env.NEXT_PUBLIC_SITE_URL?.trim() || null,
  };
}

export async function databaseHealth(): Promise<{ ok: boolean; latency_ms: number | null }> {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, latency_ms: Date.now() - started };
  } catch {
    return { ok: false, latency_ms: null };
  }
}

export async function getSystemStatus() {
  const checks = systemChecks();
  const database = await databaseHealth();
  const missing = checks.filter((c) => c.required && !c.ok).map((c) => c.id);
  return {
    /** Database reachable. */
    ok: database.ok,
    /** Database reachable and every production requirement configured. */
    ready: database.ok && missing.length === 0,
    checked_at: new Date().toISOString(),
    environment: environmentInfo(),
    database,
    checks,
    missing,
  };
}

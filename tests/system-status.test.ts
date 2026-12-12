import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { systemChecks } from "@/lib/system-status";

const KEYS = [
  "DATABASE_URL", "AUTH_SECRET", "NEXT_PUBLIC_SITE_URL", "SMTP_HOST", "CRON_SECRET",
  "BLOB_READ_WRITE_TOKEN", "BLOB_STORE_ID", "VERCEL_OIDC_TOKEN",
  "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN",
  "AI_API_KEY", "OPENAI_API_KEY", "NEON_AI_GATEWAY_BASE_URL", "NEON_AI_GATEWAY_TOKEN",
] as const;

const check = (id: string) => {
  const found = systemChecks().find((c) => c.id === id);
  if (!found) throw new Error(`missing check ${id}`);
  return found;
};

function configureProduction() {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DATABASE_URL", "postgresql://example");
  vi.stubEnv("AUTH_SECRET", "x".repeat(32));
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://lost.example.edu");
  vi.stubEnv("SMTP_HOST", "smtp.example.edu");
  vi.stubEnv("CRON_SECRET", "cron-secret");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "blob-token");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "upstash-token");
}

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const key of KEYS) delete process.env[key];
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("systemChecks", () => {
  it("reports every required setting as configured in production", () => {
    configureProduction();
    const required = systemChecks().filter((c) => c.required);
    expect(required.length).toBeGreaterThan(0);
    expect(required.every((c) => c.ok)).toBe(true);
  });

  it("flags missing production requirements without exposing values", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(check("smtp").ok).toBe(false);
    expect(check("smtp").value).toMatch(/refused/i);
    expect(check("blob").ok).toBe(false);
    expect(check("blob").value).toMatch(/inline postgres/i);
    expect(check("rate-limit").ok).toBe(false);
    expect(check("cron").ok).toBe(false);
    expect(check("database").ok).toBe(false);
  });

  it("rejects a short session secret and a non-https public URL in production", () => {
    configureProduction();
    vi.stubEnv("AUTH_SECRET", "too-short");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://lost.example.edu");
    expect(check("auth").ok).toBe(false);
    expect(check("site-url").ok).toBe(false);
  });

  it("detects Vercel OIDC blob credentials", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_123");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "oidc-token");
    expect(check("blob").ok).toBe(true);
    expect(check("blob").value).toMatch(/vercel blob/i);
  });

  it("keeps development hints instead of production failures", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(check("smtp").ok).toBe(false);
    expect(check("smtp").value).toMatch(/server log/i);
    expect(check("site-url").required).toBe(true);
  });

  it("never includes a secret in a reported value", () => {
    configureProduction();
    vi.stubEnv("AUTH_SECRET", "super-secret-value-that-must-not-leak");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "upstash-secret-that-must-not-leak");
    vi.stubEnv("CRON_SECRET", "cron-secret-that-must-not-leak");
    const values = systemChecks().map((c) => c.value).join(" ");
    expect(values).not.toContain("super-secret-value-that-must-not-leak");
    expect(values).not.toContain("upstash-secret-that-must-not-leak");
    expect(values).not.toContain("cron-secret-that-must-not-leak");
  });
});

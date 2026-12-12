import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Shared limiter. With UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN set, every
// Vercel instance uses the same sliding-window counters. Without them (local dev, or
// Redis being unreachable) it falls back to an in-memory map that is per instance.
const hits = new Map<string, number[]>();
function memory(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

let client: { url: string; token: string; redis: Redis } | null = null;
const limiters = new Map<string, Ratelimit>();
let warned = false;

/** One Redis client per credential pair; recreated if the environment changes. */
function shared(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    if (!warned && process.env.NODE_ENV === "production") {
      warned = true;
      console.warn("[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN are not set; limits are per instance. See docs/VERCEL.md.");
    }
    return null;
  }
  if (!client || client.url !== url || client.token !== token) {
    client = { url, token, redis: new Redis({ url, token }) };
    limiters.clear();
  }
  return client.redis;
}

/** Limiters are immutable, so reuse one per (limit, window) pair instead of rebuilding each call. */
function limiterFor(redis: Redis, limit: number, windowMs: number): Ratelimit {
  const id = `${limit}:${windowMs}`;
  let limiter = limiters.get(id);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
      prefix: "rnsit:rl",
      timeout: 2000,   // resolve quickly instead of hanging the request if Upstash is slow
      analytics: false,
    });
    limiters.set(id, limiter);
  }
  return limiter;
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const redis = shared();
  if (!redis) return memory(key, limit, windowMs);
  try {
    const result = await limiterFor(redis, limit, windowMs).limit(key);
    // The SDK fails open on its own timeout; keep per-instance protection while Redis is slow.
    if (result.reason === "timeout") return memory(key, limit, windowMs);
    return result.success;
  } catch (e) {
    console.error("rate limit store unavailable, using in-memory fallback", e);   // never lock everyone out because Redis is down
    return memory(key, limit, windowMs);
  }
}

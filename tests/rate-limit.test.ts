import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mock = vi.hoisted(() => ({
  redisCtor: vi.fn(),
  rateCtor: vi.fn(),
  slidingWindow: vi.fn(() => ({ algorithm: "sliding" })),
  limit: vi.fn(),
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    constructor(options: unknown) { mock.redisCtor(options); }
  },
}));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = mock.slidingWindow;
    limit = mock.limit;
    constructor(options: unknown) { mock.rateCtor(options); }
  },
}));

import { rateLimit } from "@/lib/rate-limit";

const ok = { success: true, limit: 5, remaining: 4, reset: 0 };
const denied = { success: false, limit: 5, remaining: 0, reset: 0 };

function useShared(token: string) {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", token);
}

beforeEach(() => {
  mock.redisCtor.mockClear();
  mock.rateCtor.mockClear();
  mock.slidingWindow.mockClear();
  mock.slidingWindow.mockReturnValue({ algorithm: "sliding" });
  mock.limit.mockReset();
  mock.limit.mockResolvedValue(ok);
  vi.unstubAllEnvs();
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("without Upstash", () => {
  it("enforces the limit in memory per instance", async () => {
    const key = `memory:${Math.random()}`;
    expect(await rateLimit(key, 3, 60_000)).toBe(true);
    expect(await rateLimit(key, 3, 60_000)).toBe(true);
    expect(await rateLimit(key, 3, 60_000)).toBe(true);
    expect(await rateLimit(key, 3, 60_000)).toBe(false);
    expect(mock.limit).not.toHaveBeenCalled();
  });

  it("stays in memory when only one credential is present", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    const key = `half:${Math.random()}`;
    expect(await rateLimit(key, 1, 60_000)).toBe(true);
    expect(await rateLimit(key, 1, 60_000)).toBe(false);
    expect(mock.limit).not.toHaveBeenCalled();
  });
});

describe("with Upstash", () => {
  it("uses the shared sliding-window limiter and reuses it", async () => {
    useShared("token-shared-1");
    mock.limit.mockResolvedValueOnce(ok).mockResolvedValueOnce(denied);
    const key = `shared:${Math.random()}`;

    expect(await rateLimit(key, 5, 60_000)).toBe(true);
    expect(await rateLimit(key, 5, 60_000)).toBe(false);

    expect(mock.redisCtor).toHaveBeenCalledWith({ url: "https://example.upstash.io", token: "token-shared-1" });
    expect(mock.rateCtor).toHaveBeenCalledTimes(1);   // cached per (limit, window)
    expect(mock.slidingWindow).toHaveBeenCalledWith(5, "60000 ms");
    expect(mock.limit).toHaveBeenNthCalledWith(1, key);
    expect(mock.limit).toHaveBeenNthCalledWith(2, key);
  });

  it("keeps separate limiters for different windows", async () => {
    useShared("token-shared-2");
    const key = `windows:${Math.random()}`;
    await rateLimit(key, 5, 60_000);
    await rateLimit(key, 5, 3600_000);
    expect(mock.rateCtor).toHaveBeenCalledTimes(2);
    expect(mock.slidingWindow).toHaveBeenNthCalledWith(1, 5, "60000 ms");
    expect(mock.slidingWindow).toHaveBeenNthCalledWith(2, 5, "3600000 ms");
  });

  it("falls back to memory if Redis fails", async () => {
    useShared("token-shared-3");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    mock.limit.mockRejectedValue(new Error("redis down"));
    const key = `fallback:${Math.random()}`;

    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(false);
    expect(mock.limit).toHaveBeenCalledTimes(3);
    expect(logged).toHaveBeenCalled();
  });

  it("falls back to memory when the SDK times out", async () => {
    useShared("token-shared-4");
    mock.limit.mockResolvedValue({ ...ok, reason: "timeout" });
    const key = `timeout:${Math.random()}`;

    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(true);
    expect(await rateLimit(key, 2, 60_000)).toBe(false);
    expect(mock.limit).toHaveBeenCalledTimes(3);
  });

  it("rebuilds the client when credentials change", async () => {
    useShared("token-a");
    await rateLimit(`change:${Math.random()}`, 5, 60_000);
    useShared("token-b");
    await rateLimit(`change:${Math.random()}`, 5, 60_000);

    expect(mock.redisCtor).toHaveBeenCalledTimes(2);
    expect(mock.redisCtor).toHaveBeenNthCalledWith(1, { url: "https://example.upstash.io", token: "token-a" });
    expect(mock.redisCtor).toHaveBeenNthCalledWith(2, { url: "https://example.upstash.io", token: "token-b" });
  });
});

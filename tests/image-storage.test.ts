import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

import { blobConfigured, deleteImageBlobs, readImageBytes, storeImageBlob } from "@/lib/image-storage";
import { MAX_IMAGE_BYTES } from "@/lib/validation";

const stream = (text: string) => new Response(text).body!;

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_STORE_ID;
  delete process.env.VERCEL_OIDC_TOKEN;
});

afterEach(() => vi.unstubAllEnvs());

describe("blob configuration", () => {
  it("stays off without credentials", () => {
    expect(blobConfigured()).toBe(false);
  });

  it("detects a read-write token", () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_test");
    expect(blobConfigured()).toBe(true);
  });

  it("detects OIDC credentials", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "oidc_test");
    expect(blobConfigured()).toBe(true);
    delete process.env.BLOB_STORE_ID;
    expect(blobConfigured()).toBe(false);
  });
});

describe("storing images", () => {
  it("uploads private blobs with the verified content type and a unique path", async () => {
    blob.put.mockResolvedValue({ url: "https://store.private.blob.vercel-storage.com/reports/u/a.jpg", pathname: "reports/u/a.jpg" });
    const bytes = Buffer.from("jpeg-bytes");
    const result = await storeImageBlob("11111111-1111-1111-1111-111111111111", bytes, "image/jpeg");

    expect(blob.put).toHaveBeenCalledOnce();
    const [pathname, body, options] = blob.put.mock.calls[0];
    expect(pathname).toMatch(/^reports\/11111111-1111-1111-1111-111111111111\/[0-9a-f-]{36}\.jpg$/);
    expect(body).toBe(bytes);
    expect(options).toMatchObject({ access: "private", contentType: "image/jpeg", addRandomSuffix: false });
    expect(result.url).toContain("/reports/");
  });

  it("never treats a blob upload as public", async () => {
    blob.put.mockResolvedValue({ url: "https://x", pathname: "x" });
    await storeImageBlob("u", Buffer.from("x"), "image/png");
    expect(blob.put.mock.calls[0][2].access).toBe("private");
  });
});

describe("reading images", () => {
  it("reads inline Postgres bytes without touching Blob", async () => {
    const bytes = await readImageBytes({ data: new Uint8Array([1, 2, 3]), url: null });
    expect([...bytes!]).toEqual([1, 2, 3]);
    expect(blob.get).not.toHaveBeenCalled();
  });

  it("streams a private blob when the row has a URL", async () => {
    blob.get.mockResolvedValue({ statusCode: 200, stream: stream("from-blob") });
    const bytes = await readImageBytes({ data: null, url: "https://store.private/a.jpg" });
    expect(bytes?.toString()).toBe("from-blob");
    expect(blob.get).toHaveBeenCalledWith("https://store.private/a.jpg", { access: "private" });
  });

  it("returns null when the blob is missing or unchanged", async () => {
    blob.get.mockResolvedValueOnce(null);
    expect(await readImageBytes({ data: null, url: "https://store.private/missing.jpg" })).toBeNull();
    blob.get.mockResolvedValueOnce({ statusCode: 304, stream: null });
    expect(await readImageBytes({ data: null, url: "https://store.private/304.jpg" })).toBeNull();
  });

  it("returns null for a row with no content at all", async () => {
    expect(await readImageBytes({ data: null, url: null })).toBeNull();
  });
});

describe("deleting images", () => {
  it("de-duplicates and batches Blob deletions", async () => {
    const urls = Array.from({ length: 205 }, (_, i) => `https://store.private/${i}.jpg`);
    const removed = await deleteImageBlobs([...urls, urls[0]]);
    expect(removed).toBe(205);
    expect(blob.del).toHaveBeenCalledTimes(3);
    expect(blob.del.mock.calls.map((c) => c[0].length)).toEqual([100, 100, 5]);
  });

  it("does nothing when there are no URLs", async () => {
    expect(await deleteImageBlobs([])).toBe(0);
    expect(blob.del).not.toHaveBeenCalled();
  });
});

describe("upload ceiling", () => {
  it("is 2 MB", () => {
    expect(MAX_IMAGE_BYTES).toBe(2 * 1024 * 1024);
  });
});

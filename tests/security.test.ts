import { describe, it, expect, beforeAll } from "vitest";
import { hashPassword, checkPassword, newToken, hashToken } from "@/lib/security";
import { signToken, verifyToken } from "@/lib/jwt";
beforeAll(() => { process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123"; });
describe("passwords and tokens", () => {
  it("verifies correct passwords only", async () => {
    const h = await hashPassword("Correct-Horse-1");
    expect(await checkPassword("Correct-Horse-1", h)).toBe(true);
    expect(await checkPassword("wrong", h)).toBe(false);
    expect(await checkPassword("anything", null)).toBe(false);
  });
  it("stores only a hash of single-use tokens", () => {
    const t = newToken(); expect(t.raw).not.toBe(t.hash); expect(hashToken(t.raw)).toBe(t.hash);
  });
});
describe("session tokens", () => {
  it("round-trips and rejects tampering", async () => {
    const tok = await signToken("user-1", true);
    const session = await verifyToken(tok);
    expect(session).toMatchObject({ userId: "user-1", mfa: true });
    expect(session?.expiresAt).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(await verifyToken(tok.slice(0, -2) + "xx")).toBeNull();
    expect(await verifyToken(undefined)).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { scoreMatch, similarity, WEIGHTS } from "@/lib/matching";
const lost = { item_name: "Black leather wallet", category: "wallets", description: "Black wallet with a blue card inside", brand: "Fossil", color: "black", event_date: "2026-03-10", location: "Library" };
describe("matching score", () => {
  it("weights sum to 100", () => expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100));
  it("scores a close pair high", () => {
    const r = scoreMatch(lost, { ...lost, item_name: "Leather wallet black", event_date: "2026-03-11", description: "Wallet black with blue card" });
    expect(r.isMatch).toBe(true); expect(r.score).toBeGreaterThan(70); expect(r.score).toBeLessThanOrEqual(100);
  });
  it("scores unrelated items low", () => {
    const r = scoreMatch(lost, { item_name: "Physics textbook", category: "books", description: "Thick blue book", color: "blue", event_date: "2026-01-01", location: "Canteen" });
    expect(r.isMatch).toBe(false); expect(r.score).toBeLessThan(25);
  });
  it("similarity is symmetric and bounded", () => {
    expect(similarity("abc", "abc")).toBe(1); expect(similarity("wallet", "bottle")).toBe(similarity("bottle", "wallet"));
  });
});

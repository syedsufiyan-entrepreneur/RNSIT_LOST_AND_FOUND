import { describe, it, expect } from "vitest";
import { registerSchema, loginSchema, reportSchema } from "@/lib/validation";

describe("college e-mail validation", () => {
  const base = { full_name: "Test User", password: "Abcdefghij1", confirm: "Abcdefghij1" };
  it("accepts @rnsit.ac.in", () => expect(registerSchema.safeParse({ ...base, email: "Student@RNSIT.ac.in" }).success).toBe(true));
  it.each(["a@gmail.com", "a@rnsit.ac.in.evil.com", "a@evilrnsit.ac.in", "a@sub.rnsit.ac.in", "a@rnsit.ac.in@x.com"])("rejects %s", (email) => {
    expect(registerSchema.safeParse({ ...base, email }).success).toBe(false);
    expect(loginSchema.safeParse({ email, password: "x" }).success).toBe(false);
  });
  it("rejects weak or mismatched passwords", () => {
    expect(registerSchema.safeParse({ ...base, email: "a@rnsit.ac.in", password: "short", confirm: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, email: "a@rnsit.ac.in", confirm: "Different1234" }).success).toBe(false);
  });
});
describe("report validation", () => {
  const ok = { type: "lost", item_name: "Black wallet", category: "wallets", description: "Leather wallet", event_date: "2026-01-10", location: "Library" };
  it("accepts a valid report", () => expect(reportSchema.safeParse(ok).success).toBe(true));
  it("rejects unknown categories and future dates", () => {
    expect(reportSchema.safeParse({ ...ok, category: "weapons" }).success).toBe(false);
    expect(reportSchema.safeParse({ ...ok, event_date: "2999-01-01" }).success).toBe(false);
  });
});

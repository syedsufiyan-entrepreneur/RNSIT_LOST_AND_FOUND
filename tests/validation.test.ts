import { describe, it, expect } from "vitest";
import { registerSchema, loginSchema, forgotSchema, reportSchema } from "@/lib/validation";

describe("college e-mail validation", () => {
  const base = { full_name: "Test User", password: "Abcdefghij1", confirm: "Abcdefghij1" };
  it("accepts @rnsit.ac.in and stores it trimmed + lowercased", () => {
    const parsed = registerSchema.safeParse({ ...base, email: "  USER@RNSIT.AC.IN  " });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.email).toBe("user@rnsit.ac.in");
    expect(loginSchema.safeParse({ email: "USER@RNSIT.AC.IN", password: "x" }).success).toBe(true);
    expect(forgotSchema.safeParse({ email: "USER@RNSIT.AC.IN" }).success).toBe(true);
  });
  it.each([
    "user@gmail.com",
    "user@rnsit.ac.in.evil.com",
    "user@evil-rnsit.ac.in",
    "user@evilrnsit.ac.in",
    "user@sub.rnsit.ac.in",
    "user@rnsit.ac.in@x.com",
  ])("rejects %s on register, login and forgot", (email) => {
    expect(registerSchema.safeParse({ ...base, email }).success).toBe(false);
    expect(loginSchema.safeParse({ email, password: "x" }).success).toBe(false);
    expect(forgotSchema.safeParse({ email }).success).toBe(false);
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

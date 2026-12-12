import { describe, expect, it, vi } from "vitest";

// The server action reads the client IP and may start a session on success.
vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => "127.0.0.1" }),
  cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

// Validation must reject before any database access; the mock proves it is untouched.
const { findUnique } = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique },
    authToken: { create: vi.fn() },
    counter: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { signUp } from "@/actions/auth";

function form(email: string) {
  const fd = new FormData();
  fd.set("full_name", "Test User");
  fd.set("email", email);
  fd.set("password", "Abcdefghij1");
  fd.set("confirm", "Abcdefghij1");
  return fd;
}

describe("signUp server action", () => {
  it("rejects a gmail.com address directly at the action", async () => {
    const result = await signUp(undefined, form("user@gmail.com"));
    expect(result).toEqual({ error: "Use your @rnsit.ac.in college email" });
    expect(findUnique).not.toHaveBeenCalled();
  });
});

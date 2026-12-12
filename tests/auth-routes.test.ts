import { describe, it, expect } from "vitest";
import { isPublicPath, loginNotice, safeNext } from "@/lib/auth-routes";

describe("public route matching", () => {
  it("lets guests browse the home page, search and auth pages", () => {
    for (const path of ["/", "/search", "/search?category=wallets", "/safety", "/privacy", "/login", "/register", "/forgot-password", "/reset-password", "/admin/login", "/auth/verify", "/auth/clear"]) {
      expect(isPublicPath(path.split("?")[0])).toBe(true);
    }
  });

  it("keeps posting, reports and private app pages protected", () => {
    for (const path of ["/report/lost", "/report/found", "/reports/123", "/dashboard", "/my-reports", "/messages", "/matches", "/profile", "/admin", "/admin/users"]) {
      expect(isPublicPath(path)).toBe(false);
    }
  });

  it("does not treat lookalike prefixes as public", () => {
    expect(isPublicPath("/searching")).toBe(false);
    expect(isPublicPath("/loginfoo")).toBe(false);
    expect(isPublicPath("/administrator")).toBe(false);
  });
});

describe("post-login redirect", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/report/lost")).toBe("/report/lost");
    expect(safeNext("/search?category=phones")).toBe("/search?category=phones");
  });

  it("rejects external, protocol-relative and auth-page targets", () => {
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/dashboard");
    expect(safeNext("/login?next=/dashboard")).toBe("/dashboard");
    expect(safeNext("/admin")).toBe("/dashboard");
    expect(safeNext(undefined)).toBe("/dashboard");
  });
});

describe("login notices", () => {
  it("explains why a guest was redirected", () => {
    expect(loginNotice("/report/lost", false)).toBe("post");
    expect(loginNotice("/report/found", false)).toBe("post");
    expect(loginNotice("/my-reports", true)).toBe("expired");
    expect(loginNotice("/my-reports", false)).toBe("login");
  });
});

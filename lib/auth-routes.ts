/**
 * Route rules shared by middleware (Edge) and the auth server actions.
 * Keeping them here means the public/protected split and the post-login
 * redirect can be unit-tested without booting Next.js.
 */

/** Paths that never require a session. Prefix matching is handled below. */
export const PUBLIC_PATHS = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/privacy",
  "/safety",
  "/search",
  "/admin/login",
  "/robots.txt",
  "/sitemap.xml",
] as const;

export function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  // Verification / sign-out links must work even without a valid session.
  if (pathname === "/auth" || pathname.startsWith("/auth/")) return true;
  return PUBLIC_PATHS.some(
    (p) => p !== "/" && (pathname === p || pathname.startsWith(`${p}/`)),
  );
}

/**
 * A safe "next" destination is a same-site absolute path. We reject
 * protocol-relative (`//evil`), backslash tricks (`/\evil`) and auth pages so
 * a successful sign-in never bounces the person straight back to a login form.
 */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  const next = typeof value === "string" ? value.trim() : "";
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.startsWith("/\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  const pathname = next.split(/[?#]/, 1)[0];
  if (/^\/(login|register|forgot-password|reset-password|admin)(\/|$)/.test(pathname)) return fallback;
  return next;
}

export type LoginNotice = "post" | "login" | "expired";

/** Why a guest is being sent to the login page, used for the notice banner. */
export function loginNotice(pathname: string, hadToken: boolean): LoginNotice {
  if (/^\/report\/(lost|found)(\/|$)/.test(pathname)) return "post";
  return hadToken ? "expired" : "login";
}

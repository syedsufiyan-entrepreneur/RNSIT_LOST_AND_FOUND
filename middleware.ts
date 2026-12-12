import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, signToken, verifyToken, sessionCookieOptions, type SessionToken } from "@/lib/jwt";
import { isPublicPath, loginNotice } from "@/lib/auth-routes";

/** Refresh a session that is within its final day so active users are not signed out mid-task. */
const REFRESH_WINDOW_SECONDS = 24 * 60 * 60;

async function withSessionRefresh(res: NextResponse, session: SessionToken | null) {
  if (!session) return res;
  const secondsLeft = session.expiresAt - Math.floor(Date.now() / 1000);
  if (secondsLeft > 0 && secondsLeft <= REFRESH_WINDOW_SECONDS) {
    res.cookies.set(COOKIE, await signToken(session.userId, session.mfa), sessionCookieOptions());
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = req.cookies.get(COOKIE)?.value;

  // A misconfigured AUTH_SECRET must not make public pages crash.
  let session: SessionToken | null = null;
  try { session = await verifyToken(token); } catch { session = null; }

  if (isPublicPath(pathname)) return withSessionRefresh(NextResponse.next(), session);

  if (!session) {
    const url = req.nextUrl.clone();
    const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
    url.pathname = isAdmin ? "/admin/login" : "/login";
    url.search = "";
    if (!isAdmin) {
      url.searchParams.set("next", `${pathname}${search}`);
      url.searchParams.set("notice", loginNotice(pathname, Boolean(token)));
    }
    return NextResponse.redirect(url);
  }

  return withSessionRefresh(NextResponse.next(), session);
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|fonts|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?|ttf|otf)$).*)"] };

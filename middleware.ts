import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_API = ["/api/auth", "/api/webhooks", "/api/health"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Public routes
  if (
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    PUBLIC_API.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.next();
  }

  // Protect /dashboard and /api (except public above)
  const needsAuth = pathname.startsWith("/dashboard") || pathname.startsWith("/api/");
  if (!needsAuth) return NextResponse.next();

  const token = req.cookies.get("__tony_session")?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    const res = NextResponse.redirect(url);
    // Avoid caching the redirect — prevents stale session after APP_SECRET rotation
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  // Validate session signature without DB hit (jose verify). Expired/invalid -> clear cookie + redirect.
  // We keep it lightweight: try decode via jose; if it throws, treat as invalid.
  // Note: middleware is edge-compatible — we only check token presence + basic expiry claim; full verify happens in server components/routes via lib/auth.
  // If token looks expired (exp < now), redirect to login with next.
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const payload = JSON.parse(Buffer.from(parts[1] ?? "", "base64url").toString("utf-8")) as { exp?: number };
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        const url = req.nextUrl.clone();
        url.pathname = "/login";
        url.searchParams.set("next", pathname);
        url.searchParams.set("error", "session_expired");
        const res = NextResponse.redirect(url);
        res.cookies.delete("__tony_session");
        res.headers.set("Cache-Control", "no-store");
        return res;
      }
    }
  } catch {
    // ignore parse errors, let server route handle full verify
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};

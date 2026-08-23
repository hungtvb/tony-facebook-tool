import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_API = ["/api/auth", "/api/webhooks", "/api/health"];

// Simple in-memory rate limit (per worker, resets on cold start). Enough for abuse guard; production can swap to Redis.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_POST = 20; // 20 POST /api/pages/* per minute per IP
const buckets = new Map<string, number[]>();
function isRateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = buckets.get(key) ?? [];
  const fresh = arr.filter((t) => now - t < windowMs);
  fresh.push(now);
  buckets.set(key, fresh);
  // prune old keys to avoid memory leak
  if (buckets.size > 5000) {
    const oldest = [...buckets.keys()].slice(0, 1000);
    oldest.forEach((k) => buckets.delete(k));
  }
  return fresh.length > max;
}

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
  // Rate limit sensitive POSTs (composer, billing)
  if (req.method === "POST" && (pathname.startsWith("/api/pages/") || pathname.startsWith("/api/billing/"))) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
    const key = `${ip}:${pathname.split("/").slice(0,4).join("/")}`;
    if (isRateLimited(key, RATE_LIMIT_MAX_POST, RATE_LIMIT_WINDOW_MS)) {
      return NextResponse.json({ error: "Quá nhiều yêu cầu — vui lòng thử lại sau ít phút.", code: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } as unknown as Record<string,string> });
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};

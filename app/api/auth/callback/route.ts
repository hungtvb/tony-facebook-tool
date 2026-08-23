import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { exchangeLongLivedToken, getMe } from "@/lib/fb";
import { setSessionCookie } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  if (error) {
    const errCode = error === "access_denied" ? "access_denied" : error;
    const res = NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errCode)}`);
    // Clear stale oauth state on deny so retry starts fresh
    res.cookies.delete("__tony_oauth_state");
    console.warn("[auth/callback] FB returned error:", error, "state_present:", !!state);
    return res;
  }
  if (!code || !state) {
    const res = NextResponse.redirect(`${origin}/login?error=fb_denied`);
    res.cookies.delete("__tony_oauth_state");
    console.warn("[auth/callback] missing code/state", { hasCode: !!code, hasState: !!state });
    return res;
  }
  const expected = req.cookies.get("__tony_oauth_state")?.value;
  if (!expected || expected !== state) {
    const res = NextResponse.redirect(`${origin}/login?error=state_mismatch`);
    res.cookies.delete("__tony_oauth_state");
    console.warn("[auth/callback] state mismatch", { expected: expected?.slice(0, 12), got: state?.slice(0, 12) });
    return res;
  }
  let next = "/dashboard";
  try {
    const parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf-8")) as { next?: string };
    if (parsed?.next && typeof parsed.next === "string" && parsed.next.startsWith("/")) next = parsed.next;
  } catch {}
  const redirectUri = `${origin}/api/auth/callback`;
  let shortToken: string;
  try {
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !appSecret) throw new Error("FB app not configured");
    const url = new URL("https://graph.facebook.com/v20.0/oauth/access_token");
    url.searchParams.set("client_id", appId);
    url.searchParams.set("client_secret", appSecret);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("code", code);
    const r = await fetch(url.toString(), { cache: "no-store" });
    const j = (await r.json()) as Record<string, unknown>;
    if (!r.ok || (j as { error?: unknown }).error) {
      const e = (j.error ?? j) as Record<string, unknown>;
      throw new Error((e.message as string) ?? "token exchange failed");
    }
    shortToken = j.access_token as string;
    if (!shortToken) throw new Error("no access_token");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "token_failed";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(msg)}`);
  }
  let longToken = shortToken;
  try {
    const ll = await exchangeLongLivedToken(shortToken);
    longToken = ll.access_token;
  } catch {}
  let me: { id: string; name: string; email?: string; picture?: { data: { url: string } } };
  try {
    me = await getMe(longToken);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "me_failed";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(msg)}`);
  }
  const enc = encrypt(longToken);
  const user = await db.user.upsert({
    where: { fbUserId: me.id },
    update: {
      name: me.name,
      email: me.email ?? undefined,
      avatar: me.picture?.data?.url ?? undefined,
      accessTokenEncrypted: enc,
    },
    create: {
      fbUserId: me.id,
      name: me.name,
      email: me.email,
      avatar: me.picture?.data?.url,
      accessTokenEncrypted: enc,
      plan: "FREE",
    },
  });
  await setSessionCookie({
    userId: user.id,
    fbUserId: user.fbUserId,
    name: user.name,
    email: user.email ?? undefined,
    plan: user.plan,
    activePageId: user.activePageId ?? undefined,
  });
  const res = NextResponse.redirect(`${origin}${next}`);
  res.cookies.delete("__tony_oauth_state");
  return res;
}

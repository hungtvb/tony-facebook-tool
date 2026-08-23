import { NextRequest, NextResponse } from "next/server";
import * as crypto from "crypto";

const FB_OAUTH_BASE = "https://www.facebook.com/v20.0/dialog/oauth";
const SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "pages_read_user_content",
  "public_profile",
  "email",
].join(",");

export async function GET(req: NextRequest) {
  const appId = process.env.FACEBOOK_APP_ID;
  if (!appId) return NextResponse.json({ error: "FACEBOOK_APP_ID not set" }, { status: 500 });
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const nextParam = req.nextUrl.searchParams.get("next") ?? "/dashboard";
  const stateRaw = JSON.stringify({ next: nextParam, nonce: crypto.randomBytes(8).toString("hex") });
  const state = Buffer.from(stateRaw).toString("base64url");
  const redirectUri = `${origin}/api/auth/callback`;
  const url = new URL(FB_OAUTH_BASE);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("response_type", "code");
  const res = NextResponse.redirect(url.toString());
  res.cookies.set("__tony_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
    secure: proto === "https",
  });
  return res;
}

import * as jose from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "__tony_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export type SessionPayload = {
  userId: string;
  fbUserId: string;
  name: string;
  email?: string;
  plan: string;
  activePageId?: string;
};

function getJwtSecret(): Uint8Array {
  const s = process.env.APP_SECRET;
  if (!s) throw new Error("APP_SECRET is not set");
  if (s.length < 32) console.warn("[auth] APP_SECRET too short (<32) — use 32+ random chars");
  return new TextEncoder().encode(s.length < 32 ? s.padEnd(32, "0") : s.slice(0, 64));
}

export async function signSession(payload: SessionPayload): Promise<string> {
  const secret = getJwtSecret();
  return await new jose.SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const secret = getJwtSecret();
    const { payload } = await jose.jwtVerify(token, secret);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

export async function requireSession(): Promise<SessionPayload> {
  const s = await getSession();
  if (!s) throw new Error("UNAUTHORIZED");
  return s;
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  // Also clear activePageId helper cookie if present (Pages robustness)
  try { store.delete("active_page_id"); } catch {}
}

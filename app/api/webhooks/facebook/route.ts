import { NextRequest, NextResponse } from "next/server";
import * as crypto from "crypto";
import db from "@/lib/db";
import { logger } from "@/lib/logger";

/**
 * Facebook Webhook
 * GET verify: hub.mode=subscribe & hub.verify_token == FACEBOOK_VERIFY_TOKEN & hub.challenge -> echo challenge
 * POST event: verify X-Hub-Signature-256 (HMAC sha256 of raw body with FACEBOOK_APP_SECRET)
 * Body: { object: "page", entry: [{ id: pageId, changes: [...], messaging: [...] }] }
 * Idempotent via eventId (sha256 of raw body + header id if present)
 */

function verifySignature(raw: string, signature: string | null): boolean {
  const secret = process.env.FACEBOOK_APP_SECRET;
  if (!secret) return true; // dev open
  if (!signature) return false;
  // FB sends "sha256=<hex>"
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const verifyToken = process.env.FACEBOOK_VERIFY_TOKEN ?? "tony_verify_token_dev";
  if (mode === "subscribe" && token === verifyToken) {
    logger.info("fb_webhook_verify", { ok: true });
    return new NextResponse(challenge ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "verify failed" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const raw = await req.text().catch(() => "");
  const sig = req.headers.get("x-hub-signature-256") ?? req.headers.get("x-hub-signature");
  if (!verifySignature(raw, sig)) {
    logger.warn("fb_webhook_sig_fail", { hasSig: !!sig });
    return NextResponse.json({ error: "invalid signature", code: "invalid_signature" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw || "{}") as Record<string, unknown>; } catch { body = {}; }

  const headerId = req.headers.get("x-fb-request-id") ?? "";
  const eventId = crypto.createHash("sha256").update(raw + headerId).digest("hex").slice(0, 32);

  // Dedup: if eventId exists, return 200 idempotent
  try {
    const exists = await db.webhookEvent.findUnique({ where: { eventId } });
    if (exists) {
      logger.info("fb_webhook_dup", { eventId });
      return NextResponse.json({ ok: true, dup: true });
    }
  } catch {}

  const object = String(body.object ?? "");
  const entries = (body.entry as Array<Record<string, unknown>>) ?? [];

  // Collect minimal events for demo: count entries, extract pageIds
  let stored = 0;
  for (const entry of entries) {
    const pageId = String((entry as Record<string, unknown>).id ?? "");
    const changes = (entry as unknown as { changes?: Array<Record<string, unknown>> }).changes ?? [];
    const messaging = (entry as unknown as { messaging?: Array<Record<string, unknown>> }).messaging ?? [];
    const payloads: Array<{ type: string; data: unknown }> = [];
    for (const c of changes) payloads.push({ type: String(c.field ?? "feed"), data: c.value ?? c });
    for (const m of messaging) payloads.push({ type: "messaging", data: m });
    if (payloads.length === 0) payloads.push({ type: object || "page", data: entry });

    for (const pl of payloads) {
      const type = pl.type;
      // Rough page revoke detection: if payload contains error or permissions revoked
      const isRevoke = JSON.stringify(pl.data).toLowerCase().includes("revoke") || JSON.stringify(pl.data).includes("permissions");
      if (isRevoke) logger.warn("fb_webhook_revoke", { pageId, type });
      try {
        await db.webhookEvent.create({
          data: {
            eventId: `${eventId}_${stored}`,
            fbPageId: pageId || null,
            type,
            payload: JSON.stringify(pl.data).slice(0, 5000),
            read: false,
          },
        });
        stored++;
      } catch (e) {
        // unique collision -> skip
        if (e instanceof Error && e.message.includes("Unique")) continue;
        logger.error("fb_webhook_store_fail", { error: e instanceof Error ? e.message : String(e) });
      }
    }
  }

  // If no entries parsed, store one generic row so we have something
  if (stored === 0 && raw) {
    try {
      await db.webhookEvent.create({
        data: { eventId, fbPageId: null, type: object || "unknown", payload: raw.slice(0, 5000), read: false },
      });
      stored = 1;
    } catch {}
  }

  logger.info("fb_webhook_event", { eventId, object, stored });
  return NextResponse.json({ ok: true, stored });
}

// Deprecated: use PATCH /api/inbox instead — keep auth-gated for backwards compat
export async function PUT(req: NextRequest) {
  const { getSession } = await import("@/lib/auth");
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const owned = await db.page.findMany({ where: { userId: s.userId }, select: { fbPageId: true } });
  const ownedIds = new Set(owned.map((p) => p.fbPageId));
  const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
  const id = req.nextUrl.searchParams.get("id");
  const ids = body.ids ?? (id ? [id] : []);
  if (ids.length === 0) return NextResponse.json({ error: "id required" }, { status: 400 });
  // Only own pages
  const events = await db.webhookEvent.findMany({ where: { id: { in: ids } } as never });
  const allowed = events.filter((e) => !e.fbPageId || ownedIds.has(e.fbPageId)).map((e) => e.id);
  if (allowed.length === 0) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
  await db.webhookEvent.updateMany({ where: { id: { in: allowed } }, data: { read: true } });
  return NextResponse.json({ ok: true });
}

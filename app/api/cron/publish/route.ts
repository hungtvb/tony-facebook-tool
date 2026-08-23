import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { createPagePost, FbError } from "@/lib/fb";

/**
 * Cron publish: GET /api/cron/publish
 * Auth: CRON_SECRET header or ?token=CRON_SECRET (Vercel cron sets secret). If CRON_SECRET not set, allow in dev.
 * Picks PENDING rows where scheduledAt <= now, publishes via Graph, with lock via status update + retry/backoff.
 */
function isCronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // dev open
  const hdr = req.headers.get("x-cron-secret") ?? req.headers.get("authorization")?.replace("Bearer ", "");
  const q = req.nextUrl.searchParams.get("token");
  return hdr === secret || q === secret;
}

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) return NextResponse.json({ error: "Unauthorized cron" }, { status: 401 });

  const now = new Date();
  // Pick up to 10 due rows, ordered by scheduledAt
  const due = await db.scheduledPost.findMany({
    where: { status: "PENDING", scheduledAt: { lte: now } },
    orderBy: { scheduledAt: "asc" },
    take: 10,
  });

  if (due.length === 0) return NextResponse.json({ ok: true, processed: 0, message: "No due posts" });

  type Res = { id: string; status: string; fbPostId?: string; error?: string };
  const results: Res[] = [];

  for (const row of due) {
    // Lock: try to move PENDING -> PUBLISHING (use FAILED check to avoid double publish). Simple: update where status PENDING.
    const locked = await db.scheduledPost.updateMany({
      where: { id: row.id, status: "PENDING" },
      data: { status: "PUBLISHING" as unknown as string, attempts: { increment: 1 } },
    });
    if (locked.count === 0) {
      results.push({ id: row.id, status: "skipped_locked" });
      continue;
    }

    const fresh = await db.scheduledPost.findUnique({ where: { id: row.id } });
    if (!fresh) { results.push({ id: row.id, status: "not_found" }); continue; }

    // Rate limit guard: if many attempts, backoff
    if (fresh.attempts > 5) {
      await db.scheduledPost.update({ where: { id: row.id }, data: { status: "FAILED", lastError: "Too many attempts" } });
      results.push({ id: row.id, status: "FAILED", error: "Too many attempts" });
      continue;
    }

    try {
      const page = await db.page.findFirst({ where: { fbPageId: row.fbPageId } });
      if (!page) throw new Error("Page not found");
      const token = decrypt(page.accessTokenEncrypted);

      // Publish via scheduled_publish_time if still in future (FB supports scheduled), else immediate feed
      // Since row.scheduledAt <= now, we publish immediately.
      const scheduled = Math.floor(row.scheduledAt.getTime() / 1000);
      const nowSec = Math.floor(Date.now() / 1000);
      const isFuture = scheduled > nowSec + 60; // safety
      const fb = await createPagePost(row.fbPageId, token, {
        message: row.message ?? undefined,
        link: row.link ?? undefined,
        scheduled_publish_time: isFuture ? scheduled : undefined,
        published: isFuture ? false : undefined,
      });

      await db.scheduledPost.update({
        where: { id: row.id },
        data: { status: "PUBLISHED", fbPostId: fb.id, lastError: null },
      });
      // Quota increment? Count as publish — increment quota for user
      try {
        const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        await db.quota.upsert({
          where: { userId_period: { userId: row.userId, period } },
          update: { count: { increment: 1 } },
          create: { userId: row.userId, period, count: 1 },
        });
      } catch {}
      results.push({ id: row.id, status: "PUBLISHED", fbPostId: fb.id });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "publish failed";
      const isRateLimited = e instanceof FbError && (e.status === 429 || e.fbCode === 4 || e.fbCode === 80004);
      if (isRateLimited) {
        // backoff: revert to PENDING with error, cron will retry next minute
        await db.scheduledPost.update({ where: { id: row.id }, data: { status: "PENDING", lastError: `Rate limited: ${msg}` } });
        results.push({ id: row.id, status: "PENDING", error: `Rate limited: ${msg}` });
        // stop processing further to respect rate limit
        break;
      }
      await db.scheduledPost.update({ where: { id: row.id }, data: { status: "FAILED", lastError: msg } });
      results.push({ id: row.id, status: "FAILED", error: msg });
    }
  }

  logger.info("cron_publish", { processed: results.length, results: results.slice(0,5) });
  return NextResponse.json({ ok: true, processed: results.length, results });
}

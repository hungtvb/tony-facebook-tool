import { NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET() {
  const now = new Date().toISOString();
  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0,7) ?? "dev";
  let dbOk = false; let quotaCount: number | null = null; let queuePending: number | null = null;
  try {
    const u = await db.user.findFirst({ select: { id: true } });
    dbOk = !!u || true; // if no users, DB still reachable
    // try a simple query to verify
    await db.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch { dbOk = false; }
  try { queuePending = await db.scheduledPost.count({ where: { status: "PENDING" } }); } catch {}
  try { quotaCount = await db.quota.count(); } catch {}
  const sentry = !!process.env.SENTRY_DSN;
  return NextResponse.json({ ok: true, time: now, version, dbOk, queuePending, quotaCount, sentry, cron: "/api/cron/publish" }, { headers: { "Cache-Control": "no-store" } });
}

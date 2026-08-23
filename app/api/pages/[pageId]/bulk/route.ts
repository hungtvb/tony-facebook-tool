import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { logger } from "@/lib/logger";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { isPro } from "@/lib/quota";
import { FbError, createPagePost } from "@/lib/fb";

/**
 * Bulk import: POST /api/pages/[pageId]/bulk
 * Body: { rows: { message?: string, link?: string, scheduled_at?: string|number }[] }  (CSV parsed client-side)
 * Or multipart CSV file via lib: handled as JSON rows for simplicity (client parses CSV -> rows JSON)
 * Validation per row: scheduled_at must be 10m–75d, message+link required, partial success allowed.
 */

function parseScheduledAt(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number" && Number.isFinite(v)) {
    // accept unix sec or ms
    return v > 1e12 ? Math.floor(v / 1000) : Math.floor(v);
  }
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return n > 1e12 ? Math.floor(n / 1000) : n;
  }
  const d = new Date(s);
  if (isNaN(d.getTime())) return NaN as unknown as number;
  return Math.floor(d.getTime() / 1000);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const rows = await db.scheduledPost.findMany({
    where: { userId: s.userId, fbPageId: pageId },
    orderBy: { scheduledAt: "asc" },
    take: 100,
  });
  return NextResponse.json({ rows });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const pro = isPro(user.plan, user.planExpiresAt);
  if (!pro) return NextResponse.json({ error: "Bulk import chỉ dành cho gói PRO.", code: "needs_pro_bulk", upgradeUrl: "/billing" }, { status: 402 });

  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page not found", code: "page_not_found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as {
    rows?: Array<{ message?: string; link?: string; scheduled_at?: string | number; scheduledAt?: string | number }>;
  };
  const rows = body.rows ?? [];
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "rows rỗng — cần [{message, link, scheduled_at}]", code: "missing_rows" }, { status: 400 });
  }
  if (rows.length > 100) return NextResponse.json({ error: "Tối đa 100 dòng mỗi lần import.", code: "too_many_rows" }, { status: 400 });

  const now = Math.floor(Date.now() / 1000);
  const min = now + 600;
  const max = now + 75 * 24 * 3600;

  type Result = { index: number; ok: boolean; id?: string; error?: string; code?: string };
  const results: Result[] = [];

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i] as Record<string, unknown>;
    const message = String(raw.message ?? "").trim().slice(0, 63206);
    const linkRaw = raw.link != null ? String(raw.link).trim() : "";
    const link = linkRaw || undefined;
    const schedRaw = (raw.scheduled_at ?? raw.scheduledAt) as unknown;
    const scheduled = parseScheduledAt(schedRaw);

    if (!message && !link) {
      results.push({ index: i, ok: false, error: `Dòng ${i + 1}: thiếu message/link`, code: "missing_content" });
      continue;
    }
    if (link) {
      try { const u = new URL(link); if (!["http:", "https:"].includes(u.protocol)) throw new Error("bad"); } catch {
        results.push({ index: i, ok: false, error: `Dòng ${i + 1}: link không hợp lệ`, code: "invalid_link" });
        continue;
      }
    }
    if (scheduled == null || (Number.isNaN(scheduled as number))) {
      results.push({ index: i, ok: false, error: `Dòng ${i + 1}: scheduled_at không hợp lệ (ISO hoặc unix sec, 10m–75d)`, code: "invalid_schedule" });
      continue;
    }
    if ((scheduled as number) < min) {
      results.push({ index: i, ok: false, error: `Dòng ${i + 1}: quá gần — phải sau ${new Date(min * 1000).toLocaleString("vi-VN")}`, code: "schedule_too_soon" });
      continue;
    }
    if ((scheduled as number) > max) {
      results.push({ index: i, ok: false, error: `Dòng ${i + 1}: quá xa — trước ${new Date(max * 1000).toLocaleString("vi-VN")}`, code: "schedule_too_far" });
      continue;
    }

    // Create DB row as PENDING (cron will publish). If scheduled is near (within 10m tolerance not met above), cron will pick it soon.
    try {
      const row = await db.scheduledPost.create({
        data: {
          userId: user.id,
          pageId: page.id,
          fbPageId: pageId,
          message: message || null,
          link: link || null,
          scheduledAt: new Date((scheduled as number) * 1000),
          status: "PENDING",
        },
      });
      results.push({ index: i, ok: true, id: row.id });
    } catch (e) {
      results.push({ index: i, ok: false, error: e instanceof Error ? e.message : "db error", code: "db_error" });
    }
  }

  logger.info("bulk_import", { pageId, total: rows.length } as unknown as Record<string, unknown>);
  const okCount = results.filter((r) => r.ok).length;
  const failCount = results.length - okCount;
  logger.info("bulk_import_result", { okCount, failCount } as unknown as Record<string, unknown>);
  return NextResponse.json({ ok: failCount === 0, imported: okCount, failed: failCount, results });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const row = await db.scheduledPost.findFirst({ where: { id, userId: s.userId, fbPageId: pageId } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (row.status === "PUBLISHED") return NextResponse.json({ error: "Đã đăng rồi, không hủy được." }, { status: 400 });
  await db.scheduledPost.update({ where: { id }, data: { status: "CANCELLED" } });
  return NextResponse.json({ ok: true });
}

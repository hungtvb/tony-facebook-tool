import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";

export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pageId = req.nextUrl.searchParams.get("pageId");
  const unreadOnly = req.nextUrl.searchParams.get("unread") === "1";
  // Scope to this user's pages — WebhookEvent has no userId, so filter via owned fbPageIds
  const owned = await db.page.findMany({ where: { userId: s.userId }, select: { fbPageId: true } });
  const ownedIds = new Set(owned.map((p) => p.fbPageId));
  const where: Record<string, unknown> = {};
  // If pageId requested, must be owned
  if (pageId) {
    if (!ownedIds.has(pageId)) return NextResponse.json({ error: "Page không thuộc bạn.", code: "page_not_found" }, { status: 404 });
    (where as Record<string, unknown>).fbPageId = pageId;
  } else {
    // default: only own pages + null (generic webhooks stay hidden unless pageId filtered)
    (where as Record<string, unknown>).fbPageId = { in: [...ownedIds] } as unknown as string;
  }
  if (unreadOnly) (where as Record<string, unknown>).read = false;
  const events = await db.webhookEvent.findMany({ where: where as never, orderBy: { createdAt: "desc" }, take: 50 });
  const unreadCount = await db.webhookEvent.count({ where: { fbPageId: { in: [...ownedIds] } as unknown as string, read: false } as never });
  return NextResponse.json({ events, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; all?: boolean };
  const owned = await db.page.findMany({ where: { userId: s.userId }, select: { fbPageId: true } });
  const ownedIds = new Set(owned.map((p) => p.fbPageId));
  if (body.all) {
    // Only own pages — never mark others' events as read
    await db.webhookEvent.updateMany({ where: { fbPageId: { in: [...ownedIds] } as unknown as string, read: false } as never, data: { read: true } as never });
    return NextResponse.json({ ok: true, all: true });
  }
  if (body.id) {
    const ev = await db.webhookEvent.findUnique({ where: { id: body.id } });
    if (!ev || (ev.fbPageId && !ownedIds.has(ev.fbPageId))) return NextResponse.json({ error: "Not found", code: "not_found" }, { status: 404 });
    await db.webhookEvent.update({ where: { id: body.id }, data: { read: true } as never }).catch(() => null);
    return NextResponse.json({ ok: true, id: body.id });
  }
  return NextResponse.json({ error: "Missing id or all" }, { status: 400 });
}

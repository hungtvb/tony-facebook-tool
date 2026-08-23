import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";

export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pageId = req.nextUrl.searchParams.get("pageId");
  const unreadOnly = req.nextUrl.searchParams.get("unread") === "1";
  const where: Record<string, unknown> = {};
  if (pageId) (where as Record<string, unknown>).fbPageId = pageId;
  if (unreadOnly) (where as Record<string, unknown>).read = false;
  const events = await db.webhookEvent.findMany({ where: where as never, orderBy: { createdAt: "desc" }, take: 50 });
  const unreadCount = await db.webhookEvent.count({ where: { read: false } as never });
  return NextResponse.json({ events, unreadCount });
}

export async function PATCH(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; all?: boolean };
  if (body.all) {
    await db.webhookEvent.updateMany({ where: { read: false } as never, data: { read: true } as never });
    return NextResponse.json({ ok: true, all: true });
  }
  if (body.id) {
    await db.webhookEvent.update({ where: { id: body.id }, data: { read: true } as never }).catch(() => null);
    return NextResponse.json({ ok: true, id: body.id });
  }
  return NextResponse.json({ error: "Missing id or all" }, { status: 400 });
}

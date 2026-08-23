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

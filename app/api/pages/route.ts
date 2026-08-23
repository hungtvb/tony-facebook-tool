import { NextResponse } from "next/server";
import { getSession, setSessionCookie } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
import { getAccounts } from "@/lib/fb";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  let token: string;
  try {
    token = decrypt(user.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed, reconnect" }, { status: 401 });
  }
  try {
    const { data } = await getAccounts(token);
    // Sync to DB
    for (const p of data) {
      await db.page.upsert({
        where: { fbPageId: p.id },
        update: {
          name: p.name,
          category: p.category ?? null,
          pictureUrl: p.picture?.data?.url ?? null,
          accessTokenEncrypted: encrypt(p.access_token),
          userId: user.id,
        },
        create: {
          fbPageId: p.id,
          name: p.name,
          category: p.category,
          pictureUrl: p.picture?.data?.url,
          accessTokenEncrypted: encrypt(p.access_token),
          userId: user.id,
        },
      });
    }
    const pages = await db.page.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
    return NextResponse.json({
      pages: pages.map((p) => ({
        id: p.id,
        fbPageId: p.fbPageId,
        name: p.name,
        category: p.category,
        pictureUrl: p.pictureUrl,
      })),
      activePageId: user.activePageId,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fb error";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { pageId?: string; fbPageId?: string };
  const fbPageId = body.fbPageId ?? body.pageId;
  if (!fbPageId) return NextResponse.json({ error: "fbPageId required" }, { status: 400 });
  const page = await db.page.findFirst({ where: { fbPageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  await db.user.update({ where: { id: s.userId }, data: { activePageId: page.fbPageId } });
  // refresh session cookie with new activePageId
  await setSessionCookie({ ...s, activePageId: page.fbPageId });
  return NextResponse.json({ ok: true, activePageId: page.fbPageId });
}

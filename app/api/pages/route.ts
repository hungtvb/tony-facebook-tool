import { NextResponse } from "next/server";
import { getSession, setSessionCookie } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
import { FbError, getAccounts } from "@/lib/fb";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  let token: string;
  try {
    token = decrypt(user.accessTokenEncrypted);
  } catch {
    return NextResponse.json(
      { error: "Phiên Facebook lỗi — vui lòng kết nối lại.", code: "token_decrypt_failed", reconnectUrl: "/api/auth/facebook" },
      { status: 401 }
    );
  }

  const cachedPages = await db.page.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
  const toClient = (rows: typeof cachedPages) =>
    rows.map((p) => ({ id: p.id, fbPageId: p.fbPageId, name: p.name, category: p.category, pictureUrl: p.pictureUrl }));

  try {
    const { data } = await getAccounts(token);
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
    return NextResponse.json({ pages: toClient(pages), activePageId: user.activePageId });
  } catch (e) {
    const fb = e instanceof FbError ? e : null;
    const fbCode = fb?.fbCode;
    const status = fb?.status ?? 502;
    const msg = e instanceof Error ? e.message : "fb error";

    // 190 = OAuth token expired/revoked/invalid
    if (fbCode === 190 || status === 401) {
      // Keep cached pages if any, so UI can still show + offer reconnect
      if (cachedPages.length > 0) {
        return NextResponse.json(
          {
            pages: toClient(cachedPages),
            activePageId: user.activePageId,
            warning: "Phiên Facebook hết hạn — vui lòng kết nối lại.",
            code: "fb_token_expired",
            reconnectUrl: "/api/auth/facebook",
          },
          { status: 200 }
        );
      }
      return NextResponse.json(
        { error: "Phiên Facebook hết hạn — vui lòng kết nối lại.", code: "fb_token_expired", reconnectUrl: "/api/auth/facebook" },
        { status: 401 }
      );
    }

    // Rate limit: FB code 4, 80004, 17 or HTTP 429
    const isRateLimited = status === 429 || fbCode === 4 || fbCode === 80004 || fbCode === 17 || fbCode === 80006;
    if (isRateLimited) {
      if (cachedPages.length > 0) {
        return NextResponse.json(
          {
            pages: toClient(cachedPages),
            activePageId: user.activePageId,
            warning: "Facebook đang giới hạn tần suất — hiển thị dữ liệu đã lưu. Vui lòng thử lại sau ít phút.",
            code: "rate_limited",
            retryAfter: 60,
          },
          { status: 200, headers: { "Retry-After": "60" } }
        );
      }
      return NextResponse.json(
        { error: "Facebook đang giới hạn tần suất — vui lòng thử lại sau ít phút.", code: "rate_limited" },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    // Transient 5xx -> serve cache if available
    if (status >= 500 && cachedPages.length > 0) {
      return NextResponse.json(
        {
          pages: toClient(cachedPages),
          activePageId: user.activePageId,
          warning: "Không đồng bộ được Facebook lúc này — hiển thị dữ liệu đã lưu.",
          code: "fb_transient",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: msg, code: "fb_error" }, { status: 502 });
  }
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { pageId?: string; fbPageId?: string };
  const fbPageId = body.fbPageId ?? body.pageId;
  if (!fbPageId) return NextResponse.json({ error: "fbPageId required" }, { status: 400 });
  const page = await db.page.findFirst({ where: { fbPageId, userId: s.userId } });
  if (!page) {
    return NextResponse.json(
      { error: "Page không còn tồn tại hoặc bạn không còn quyền quản lý.", code: "page_not_found" },
      { status: 404 }
    );
  }
  await db.user.update({ where: { id: s.userId }, data: { activePageId: page.fbPageId } });
  await setSessionCookie({ ...s, activePageId: page.fbPageId });
  return NextResponse.json({ ok: true, activePageId: page.fbPageId });
}

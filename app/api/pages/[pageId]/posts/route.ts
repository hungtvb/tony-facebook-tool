import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { FbError, getPagePosts } from "@/lib/fb";

async function getPageToken(userId: string, fbPageId: string): Promise<string> {
  const page = await db.page.findFirst({ where: { fbPageId, userId } });
  if (!page) throw new Error("Page not found");
  return decrypt(page.accessTokenEncrypted);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const url = req.nextUrl;
  const q = url.searchParams.get("q")?.trim() ?? "";
  const type = url.searchParams.get("type") ?? "all";
  const rawLimit = url.searchParams.get("limit");
  const limit = Math.min(Math.max(parseInt(rawLimit ?? "20", 10) || 20, 1), 50);
  const after = url.searchParams.get("after") ?? undefined;
  const before = url.searchParams.get("before") ?? undefined;

  // Validate type
  const allowedType = ["all", "photo", "video", "link"].includes(type) ? type : "all";

  let token: string;
  try {
    token = await getPageToken(s.userId, pageId);
  } catch {
    return NextResponse.json({ error: "Page không tồn tại hoặc bạn không có quyền.", code: "page_not_found" }, { status: 404 });
  }

  try {
    const res = await getPagePosts(pageId, token, { limit: limit + 20, after, before });
    let data = res.data ?? [];

    if (allowedType !== "all") {
      const want = allowedType.toLowerCase();
      data = data.filter((p) => {
        const t = (p.type ?? "").toLowerCase();
        const st = (p.status_type ?? "").toLowerCase();
        if (want === "photo") return t === "photo" || st.includes("photo");
        if (want === "video") return t === "video" || st.includes("video");
        if (want === "link") return t === "link" || st.includes("link") || !!p.permalink_url?.includes("l.facebook");
        return true;
      });
    }
    if (q) {
      const ql = q.toLowerCase();
      // escape not needed for includes, but sanitize length
      const qSafe = ql.slice(0, 120);
      data = data.filter((p) => (p.message ?? p.story ?? "").toLowerCase().includes(qSafe));
    }
    const sliced = data.slice(0, limit);
    return NextResponse.json({
      data: sliced,
      paging: res.paging,
      meta: { q: q || null, type: allowedType, limit, count: sliced.length, totalFetched: data.length },
    });
  } catch (e) {
    if (e instanceof FbError) {
      // Cursor invalid/expired: FB returns 400 with code 100 subcode 33 or 4. Fallback to first page rather than 500.
      const fbCode = e.fbCode;
      const isCursorError = e.status === 400 && (fbCode === 100 || fbCode === 1 || fbCode === 4);
      if (isCursorError) {
        try {
          const res2 = await getPagePosts(pageId, token, { limit: limit + 20 });
          let data2 = res2.data ?? [];
          // apply same filter
          if (allowedType !== "all") {
            const want = allowedType.toLowerCase();
            data2 = data2.filter((p) => {
              const t = (p.type ?? "").toLowerCase();
              const st = (p.status_type ?? "").toLowerCase();
              if (want === "photo") return t === "photo" || st.includes("photo");
              if (want === "video") return t === "video" || st.includes("video");
              if (want === "link") return t === "link" || st.includes("link");
              return true;
            });
          }
          if (q) {
            const ql = q.toLowerCase().slice(0, 120);
            data2 = data2.filter((p) => (p.message ?? p.story ?? "").toLowerCase().includes(ql));
          }
          const sliced2 = data2.slice(0, limit);
          return NextResponse.json({
            data: sliced2,
            paging: res2.paging,
            meta: { q: q || null, type: allowedType, limit, count: sliced2.length, cursorFallback: true },
          });
        } catch {
          // fall through to normal error
        }
      }
      // Map FB codes to friendly
      if (fbCode === 190) {
        return NextResponse.json({ error: "Phiên Facebook hết hạn — vui lòng kết nối lại.", code: "fb_token_expired" }, { status: 401 });
      }
      if (e.status === 429 || fbCode === 4 || fbCode === 80004 || fbCode === 17) {
        return NextResponse.json({ error: "Facebook đang giới hạn tần suất — vui lòng thử lại sau.", code: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } as unknown as Record<string, string> });
      }
      return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : "fb error", code: "fb_unknown" }, { status: 502 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { FbError, getPagePosts, getPostDetail, deletePost } from "@/lib/fb";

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
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 50);
  const after = url.searchParams.get("after") ?? undefined;
  const before = url.searchParams.get("before") ?? undefined;

  let token: string;
  try {
    token = await getPageToken(s.userId, pageId);
  } catch {
    return NextResponse.json({ error: "Page not found or not owned" }, { status: 404 });
  }

  try {
    const res = await getPagePosts(pageId, token, { limit: limit + 20, after, before });
    let data = res.data ?? [];

    // Filter by type (client-side over fetched batch; FB doesn't filter cleanly by type)
    if (type !== "all") {
      const want = type.toLowerCase();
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
      data = data.filter((p) => (p.message ?? p.story ?? "").toLowerCase().includes(ql));
    }
    // apply limit after filter, keep paging from FB
    const sliced = data.slice(0, limit);
    return NextResponse.json({
      data: sliced,
      paging: res.paging,
      meta: { q: q || null, type, limit, count: sliced.length },
    });
  } catch (e) {
    if (e instanceof FbError) return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message : "fb error" }, { status: 502 });
  }
}

// POST not here — use /api/pages/[pageId]/posts/[postId] for detail/delete

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { deletePost, FbError, getPostDetail } from "@/lib/fb";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ pageId: string; postId: string }> }
) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId, postId } = await params;
  const fullId = postId.includes("_") ? postId : `${pageId}_${postId}`;
  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page không tồn tại hoặc bạn không có quyền.", code: "page_not_found" }, { status: 404 });
  let token: string;
  try {
    token = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }
  try {
    const post = await getPostDetail(fullId, token);
    return NextResponse.json(post);
  } catch (e) {
    if (e instanceof FbError) {
      if (e.status === 404) return NextResponse.json({ error: "Bài viết không tồn tại hoặc đã bị xóa.", code: "post_not_found" }, { status: 404 });
      if (e.fbCode === 190) return NextResponse.json({ error: "Phiên Facebook hết hạn.", code: "fb_token_expired" }, { status: 401 });
      return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : "fb error" }, { status: 502 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ pageId: string; postId: string }> }
) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId, postId } = await params;
  const fullId = postId.includes("_") ? postId : `${pageId}_${postId}`;
  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page không tồn tại hoặc bạn không có quyền.", code: "page_not_found" }, { status: 404 });
  let token: string;
  try {
    token = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }
  try {
    await deletePost(fullId, token);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof FbError) {
      if (e.status === 404) return NextResponse.json({ error: "Bài viết không tồn tại hoặc đã bị xóa.", code: "post_not_found" }, { status: 404 });
      if (e.fbCode === 190) return NextResponse.json({ error: "Phiên Facebook hết hạn.", code: "fb_token_expired" }, { status: 401 });
      if (e.status === 403 || e.status === 400) {
        return NextResponse.json({ error: e.message || "Không có quyền xóa bài này.", code: e.fbCode ?? "forbidden" }, { status: e.status });
      }
      return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : "fb error" }, { status: 502 });
  }
}

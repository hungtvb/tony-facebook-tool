import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { canPost, incrementQuota } from "@/lib/quota";
import { createPagePost, FbError, fbFetch } from "@/lib/fb";

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const status = await canPost(user.id, user.plan, user.planExpiresAt);
  return NextResponse.json({ quota: status, plan: user.plan });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as {
    message?: string;
    imageBase64?: string;
    imageUrl?: string;
    link?: string;
  };
  const message = (body.message ?? "").trim();
  if (!message && !body.imageBase64 && !body.imageUrl && !body.link) {
    return NextResponse.json({ error: "Cần message hoặc ảnh/link" }, { status: 400 });
  }

  // Quota gate FREE 30/th — cứng, trả 402
  const check = await canPost(user.id, user.plan, user.planExpiresAt);
  if (!check.allowed) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
    const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
    const upgradeUrl = host ? `${proto}://${host}/billing` : "/billing";
    return NextResponse.json(
      { error: "FREE quota exceeded (30/tháng)", quota: check, upgradeUrl },
      { status: 402 }
    );
  }

  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  let pageToken: string;
  try {
    pageToken = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }

  // FREE chỉ 1 ảnh — nếu gửi multi thì T3.2 mới cho, nhưng T3.1 chặn imageBase64 >1 là OK (client chỉ gửi 1)
  try {
    let mediaFbid: string | undefined;

    // Option 1: upload base64 image as unpublished photo to get media_fbid
    if (body.imageBase64) {
      // body.imageBase64 expected as data URL or raw base64; accept both
      const b64 = body.imageBase64.startsWith("data:") ? body.imageBase64.split(",")[1] ?? "" : body.imageBase64;
      if (b64.length > 8 * 1024 * 1024) return NextResponse.json({ error: "Ảnh quá lớn (max ~8MB)" }, { status: 413 });
      // FB photo upload: POST /{pageId}/photos with url or base64 via multipart — we use base64 via `image` param is not supported for pages;
      // Simplest: if client gives imageUrl (public URL) thì dùng link, còn base64 thì upload qua /{pageId}/photos unpublished
      // For T3.1 FREE: upload 1 ảnh unpublished then attach
      const form = new FormData();
      const blob = Buffer.from(b64, "base64");
      form.set("access_token", pageToken);
      form.set("published", "false");
      if (message) form.set("caption", message);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blobPart: any = new Blob([blob], { type: "image/jpeg" });
      form.set("source", blobPart, "photo.jpg");
      const uploadRes = await fetch(`https://graph.facebook.com/v20.0/${pageId}/photos`, { method: "POST", body: form as unknown as BodyInit });
      const uploadJson = (await uploadRes.json()) as Record<string, unknown>;
      if (!uploadRes.ok || uploadJson.error) {
        const e = (uploadJson.error ?? uploadJson) as Record<string, unknown>;
        throw new FbError((e.message as string) ?? "photo upload failed", uploadRes.status);
      }
      mediaFbid = (uploadJson.id as string) ?? (uploadJson.post_id as string);
      if (!mediaFbid) throw new FbError("No media id from photo upload", 502);
    } else if (body.imageUrl) {
      // Upload by URL (FB fetches it)
      const u = await fbFetch<{ id: string }>(`/${pageId}/photos`, pageToken, {
        method: "POST",
        body: { url: body.imageUrl, published: false, caption: message || undefined },
      });
      mediaFbid = u.id;
    }

    let result: { id: string };
    if (mediaFbid) {
      result = await createPagePost(pageId, pageToken, {
        message: message || undefined,
        attached_media: [{ media_fbid: mediaFbid }],
      });
    } else {
      result = await createPagePost(pageId, pageToken, {
        message: message || undefined,
        link: body.link || undefined,
      });
    }

    await incrementQuota(user.id);
    return NextResponse.json({ ok: true, id: result.id });
  } catch (e) {
    if (e instanceof FbError) return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message : "post failed" }, { status: 502 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { canPost, incrementQuota, isPro } from "@/lib/quota";
import { createPagePost, FbError, fbFetch } from "@/lib/fb";

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const status = await canPost(user.id, user.plan, user.planExpiresAt);
  return NextResponse.json({ quota: status, plan: user.plan, pro: isPro(user.plan, user.planExpiresAt) });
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
    imagesBase64?: string[];
    imageUrl?: string;
    link?: string;
    scheduled_publish_time?: number;
    is_published?: boolean;
  };

  const message = (body.message ?? "").trim();
  const images = body.imagesBase64 ?? (body.imageBase64 ? [body.imageBase64] : []);
  const scheduled = body.scheduled_publish_time ? Number(body.scheduled_publish_time) : undefined;
  const pro = isPro(user.plan, user.planExpiresAt);

  if (!message && images.length === 0 && !body.imageUrl && !body.link) {
    return NextResponse.json({ error: "Cần message hoặc ảnh/link" }, { status: 400 });
  }

  // Gates PRO: multi ảnh (>1), scheduled
  if (images.length > 1 && !pro) {
    return NextResponse.json({ error: "Đăng nhiều ảnh chỉ dành cho gói PRO — hãy nâng cấp để đăng 2–10 ảnh.", upgradeUrl: "/billing", quota: await canPost(user.id, user.plan, user.planExpiresAt) }, { status: 402 });
  }
  if (scheduled && !pro) {
    return NextResponse.json({ error: "Hẹn giờ đăng bài chỉ dành cho gói PRO.", upgradeUrl: "/billing" }, { status: 402 });
  }
  if (scheduled) {
    const now = Math.floor(Date.now() / 1000);
    const min = now + 600; // 10m
    const max = now + 75 * 24 * 3600; // 75d
    if (scheduled < min || scheduled > max) {
      return NextResponse.json({ error: "Thời gian hẹn đăng phải từ 10 phút đến 75 ngày kể từ bây giờ." }, { status: 400 });
    }
  }

  const check = await canPost(user.id, user.plan, user.planExpiresAt);
  if (!check.allowed) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
    const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
    const upgradeUrl = host ? `${proto}://${host}/billing` : "/billing";
    return NextResponse.json({ error: "Bạn đã dùng hết 30 bài miễn phí trong tháng — hãy nâng cấp PRO để tiếp tục đăng.", quota: check, upgradeUrl }, { status: 402 });
  }

  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  let pageToken: string;
  try {
    pageToken = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }

  try {
    const mediaIds: string[] = [];

    // Upload each image as unpublished photo
    for (const b64raw of images.slice(0, 10)) {
      const b64 = b64raw.startsWith("data:") ? (b64raw.split(",")[1] ?? "") : b64raw;
      if (b64.length > 8 * 1024 * 1024) return NextResponse.json({ error: "Ảnh quá lớn (max ~8MB mỗi ảnh)" }, { status: 413 });
      const blob = Buffer.from(b64, "base64");
      const form = new FormData();
      form.set("access_token", pageToken);
      form.set("published", "false");
      if (message && mediaIds.length === 0) form.set("caption", message);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blobPart: any = new Blob([blob], { type: "image/jpeg" });
      form.set("source", blobPart, "photo.jpg");
      const uploadRes = await fetch(`https://graph.facebook.com/v20.0/${pageId}/photos`, { method: "POST", body: form as unknown as BodyInit });
      const uploadJson = (await uploadRes.json()) as Record<string, unknown>;
      if (!uploadRes.ok || uploadJson.error) {
        const e = (uploadJson.error ?? uploadJson) as Record<string, unknown>;
        throw new FbError((e.message as string) ?? "photo upload failed", uploadRes.status);
      }
      const id = (uploadJson.id as string) ?? (uploadJson.post_id as string);
      if (!id) throw new FbError("No media id from photo upload", 502);
      mediaIds.push(id);
    }

    if (body.imageUrl && mediaIds.length === 0) {
      const u = await fbFetch<{ id: string }>(`/${pageId}/photos`, pageToken, {
        method: "POST",
        body: { url: body.imageUrl, published: false, caption: message || undefined },
      });
      mediaIds.push(u.id);
    }

    let result: { id: string };
    if (mediaIds.length > 0) {
      result = await createPagePost(pageId, pageToken, {
        message: message || undefined,
        attached_media: mediaIds.map((id) => ({ media_fbid: id })),
        scheduled_publish_time: scheduled,
        published: scheduled ? false : undefined,
      });
    } else {
      result = await createPagePost(pageId, pageToken, {
        message: message || undefined,
        link: body.link || undefined,
        scheduled_publish_time: scheduled,
        published: scheduled ? false : undefined,
      });
    }

    await incrementQuota(user.id);
    return NextResponse.json({ ok: true, id: result.id, scheduled: !!scheduled });
  } catch (e) {
    if (e instanceof FbError) return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message : "post failed" }, { status: 502 });
  }
}

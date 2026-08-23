import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { canPost, canPostAndIncrement, isPro } from "@/lib/quota";
import { createPagePost, FbError, fbFetch } from "@/lib/fb";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGES_FREE = 1;
const MAX_IMAGES_PRO = 10;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function parseDataUrl(b64raw: string): { mime: string; data: string } | null {
  if (!b64raw) return null;
  if (b64raw.startsWith("data:")) {
    const idx = b64raw.indexOf(",");
    if (idx === -1) return null;
    const head = b64raw.slice(5, idx);
    const mime = head.split(";")[0] || "image/jpeg";
    return { mime, data: b64raw.slice(idx + 1) };
  }
  return { mime: "image/jpeg", data: b64raw };
}

function isValidBase64(s: string): boolean {
  if (!s || s.length % 4 !== 0) return false;
  try { Buffer.from(s, "base64"); return true; } catch { return false; }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  void pageId;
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

  const message = (body.message ?? "").trim().slice(0, 63206);
  const images = (body.imagesBase64 ?? (body.imageBase64 ? [body.imageBase64] : [])).slice(0, 11); // allow 11 to detect overflow
  const scheduled = body.scheduled_publish_time ? Number(body.scheduled_publish_time) : undefined;
  const pro = isPro(user.plan, user.planExpiresAt);

  // Basic content validation
  if (!message && images.length === 0 && !body.imageUrl && !body.link) {
    return NextResponse.json({ error: "Cần nội dung, ảnh hoặc link để đăng.", code: "missing_content" }, { status: 400 });
  }
  if (message.length > 63206) {
    return NextResponse.json({ error: "Nội dung quá dài (tối đa 63,206 ký tự).", code: "message_too_long" }, { status: 400 });
  }

  // Image count gates
  if (images.length > MAX_IMAGES_PRO) {
    return NextResponse.json({ error: `Tối đa ${MAX_IMAGES_PRO} ảnh mỗi bài.`, code: "too_many_images" }, { status: 400 });
  }
  if (images.length > 1 && !pro) {
    return NextResponse.json({ error: "Đăng nhiều ảnh chỉ dành cho gói PRO — hãy nâng cấp để đăng 2–10 ảnh.", upgradeUrl: "/billing", code: "needs_pro_multi" }, { status: 402 });
  }

  // Validate each image: data URL parse, MIME, size, base64 validity
  for (let i = 0; i < images.length; i++) {
    const parsed = parseDataUrl(images[i]);
    if (!parsed || !parsed.data) {
      return NextResponse.json({ error: `Ảnh #${i + 1}: dữ liệu không hợp lệ.`, code: "invalid_image", index: i }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.includes(parsed.mime.toLowerCase())) {
      return NextResponse.json({ error: `Ảnh #${i + 1}: định dạng không hỗ trợ. Chỉ JPEG/PNG/WebP/GIF.`, code: "unsupported_type", index: i }, { status: 400 });
    }
    // Estimate bytes from base64 length
    const approxBytes = Math.ceil((parsed.data.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: `Ảnh #${i + 1} quá lớn (tối đa 8MB).`, code: "image_too_large", index: i }, { status: 413 });
    }
    if (!isValidBase64(parsed.data)) {
      return NextResponse.json({ error: `Ảnh #${i + 1}: base64 hỏng.`, code: "invalid_base64", index: i }, { status: 400 });
    }
  }

  if (scheduled && !pro) {
    return NextResponse.json({ error: "Hẹn giờ đăng bài chỉ dành cho gói PRO.", upgradeUrl: "/billing", code: "needs_pro_schedule" }, { status: 402 });
  }
  if (scheduled !== undefined) {
    if (!Number.isFinite(scheduled) || scheduled <= 0) {
      return NextResponse.json({ error: "Thời gian hẹn giờ không hợp lệ.", code: "invalid_schedule" }, { status: 400 });
    }
    const now = Math.floor(Date.now() / 1000);
    const min = now + 600;
    const max = now + 75 * 24 * 3600;
    if (scheduled < min) {
      const human = new Date(min * 1000).toLocaleString("vi-VN");
      return NextResponse.json({ error: `Thời gian hẹn quá gần — phải sau ${human} (ít nhất 10 phút kể từ bây giờ).`, code: "schedule_too_soon", hint: `min ${new Date(min * 1000).toISOString()}` }, { status: 400 });
    }
    if (scheduled > max) {
      const human = new Date(max * 1000).toLocaleString("vi-VN");
      return NextResponse.json({ error: `Thời gian hẹn quá xa — phải trước ${human} (tối đa 75 ngày).`, code: "schedule_too_far", hint: `max ${new Date(max * 1000).toISOString()}` }, { status: 400 });
    }
    }
  }

  // Quota check: FREE strictly 30 — pre-check fast, final atomic check at commit time
  const preCheck = await canPost(user.id, user.plan, user.planExpiresAt);
  if (!preCheck.allowed) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
    const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
    const upgradeUrl = host ? `${proto}://${host}/billing` : "/billing";
    return NextResponse.json({ error: "Bạn đã dùng hết 30 bài miễn phí trong tháng — hãy nâng cấp PRO để tiếp tục đăng.", quota: preCheck, upgradeUrl, code: "quota_exhausted" }, { status: 402 });
  }

  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page không tồn tại hoặc bạn không có quyền.", code: "page_not_found" }, { status: 404 });
  let pageToken: string;
  try {
    pageToken = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }

  // Validate link if present (basic URL)
  if (body.link) {
    try { const u = new URL(body.link); if (!["http:", "https:"].includes(u.protocol)) throw new Error("bad proto"); } catch {
      return NextResponse.json({ error: "Link không hợp lệ (phải http/https).", code: "invalid_link" }, { status: 400 });
    }
  }

  try {
    const mediaIds: string[] = [];
    const uploadErrors: { index: number; error: string }[] = [];

    for (let idx = 0; idx < images.slice(0, 10).length; idx++) {
      const b64raw = images[idx];
      const parsed = parseDataUrl(b64raw)!;
      const b64 = parsed.data;
      const mime = parsed.mime;
      const blobBytes = Buffer.from(b64, "base64");
      if (blobBytes.length > MAX_IMAGE_BYTES) {
        return NextResponse.json({ error: `Ảnh #${idx + 1} quá lớn (tối đa 8MB).`, code: "image_too_large", index: idx }, { status: 413 });
      }
      const form = new FormData();
      form.set("access_token", pageToken);
      form.set("published", "false");
      if (message && mediaIds.length === 0) form.set("caption", message);
      const blobPart = new Blob([blobBytes], { type: mime }) as unknown as Blob;
      form.set("source", blobPart, `photo_${idx}.jpg`);
      const uploadRes = await fetch(`https://graph.facebook.com/v20.0/${pageId}/photos`, { method: "POST", body: form as unknown as BodyInit });
      const uploadJson = (await uploadRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!uploadRes.ok || uploadJson.error) {
        const e = (uploadJson.error ?? uploadJson) as Record<string, unknown>;
        const msg = (e.message as string) ?? "photo upload failed";
        // Partial upload: if PRO multi and one fails, rollback already uploaded (delete) and report
        if (mediaIds.length > 0 && images.length > 1) {
          // Best-effort delete uploaded unpublished photos (FB may not support, but try)
          for (const mid of mediaIds) {
            try { await fetch(`https://graph.facebook.com/v20.0/${mid}?access_token=${encodeURIComponent(pageToken)}`, { method: "DELETE" }); } catch {}
          }
          return NextResponse.json({ error: `Upload ảnh #${idx + 1} thất bại: ${msg}. Đã hủy ${mediaIds.length} ảnh đã tải.`, code: "partial_upload_rollback", index: idx, uploaded: mediaIds.length }, { status: 502 });
        }
        throw new FbError(msg, uploadRes.status);
      }
      const id = (uploadJson.id as string) ?? (uploadJson.post_id as string);
      if (!id) throw new FbError("No media id from photo upload", 502);
      mediaIds.push(id);
    }

    if (body.imageUrl && mediaIds.length === 0) {
      try {
        const u = await fbFetch<{ id: string }>(`/${pageId}/photos`, pageToken, {
          method: "POST",
          body: { url: body.imageUrl, published: false, caption: message || undefined },
        });
        mediaIds.push(u.id);
      } catch (e) {
        if (e instanceof FbError) throw e;
        throw new FbError((e as Error).message ?? "imageUrl upload failed", 502);
      }
    }

    // Atomic quota commit: re-check race before publishing
    const quotaRes = await canPostAndIncrement(user.id, user.plan, user.planExpiresAt);
    if (!quotaRes.ok) {
      // Rollback uploaded media if any
      for (const mid of mediaIds) {
        try { await fetch(`https://graph.facebook.com/v20.0/${mid}?access_token=${encodeURIComponent(pageToken)}`, { method: "DELETE" }); } catch {}
      }
      return NextResponse.json({ error: "Bạn đã dùng hết 30 bài (vừa có người đăng cùng lúc). Vui lòng thử lại hoặc nâng cấp PRO.", code: "quota_exhausted_race", quota: { count: quotaRes.count, limit: quotaRes.limit } }, { status: 402 });
    }

    let result: { id: string };
    try {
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
    } catch (e) {
      // Publish failed after quota incremented and media uploaded: quota already counted — keep it (user attempted publish, counts as usage? No, refund.)
      // Refund quota by decrementing (only for FREE)
      if (!isPro(user.plan, user.planExpiresAt)) {
        try {
          const period = quotaRes.period;
          await db.quota.update({ where: { userId_period: { userId: user.id, period } }, data: { count: { decrement: 1 } } });
        } catch {}
      }
      throw e;
    }

    return NextResponse.json({ ok: true, id: result.id, scheduled: !!scheduled, quota: quotaRes });
  } catch (e) {
    if (e instanceof FbError) return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    return NextResponse.json({ error: e instanceof Error ? e.message : "post failed", code: "unknown" }, { status: 502 });
  }
}

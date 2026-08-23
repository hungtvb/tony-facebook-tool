import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET(req: NextRequest) {
  // Auth-gated: only own orders (was leaking all users' orders)
  const { getSession } = await import("@/lib/auth");
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const orders = await db.order.findMany({ where: { userId: s.userId }, orderBy: { createdAt: "desc" }, take: 5 });
  // Never leak amount across users; this user only
  return NextResponse.json({ ok: true, orders: orders.map((o) => ({ id: o.id, payosOrderCode: o.payosOrderCode, amount: o.amount, status: o.status, createdAt: o.createdAt, paidAt: o.paidAt })) });
}

export async function POST(req: NextRequest) {
  // PayOS webhook: { code, desc, data: { orderCode, amount, ... }, signature }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data = (body.data ?? body) as Record<string, unknown>;
  const orderCode = String(data.orderCode ?? data.order_code ?? "");
  const code = String(body.code ?? data.code ?? "");
  if (!orderCode) return NextResponse.json({ error: "orderCode missing" }, { status: 400 });

  const hasChecksum = !!process.env.PAYOS_CHECKSUM_KEY;
  const sig = (body.signature as string) ?? (body.checksum as string);
  if (hasChecksum) {
    if (!sig) return NextResponse.json({ error: "missing signature", code: "missing_signature" }, { status: 401 });
    try {
      const { verifyPayosWebhook } = await import("@/lib/payos");
      const payload = (body.data ?? body) as Record<string, unknown>;
      const ok = verifyPayosWebhook(payload as Record<string, unknown>, sig);
      if (!ok) return NextResponse.json({ error: "invalid signature", code: "invalid_signature" }, { status: 401 });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "verify failed";
      // timingSafeEqual throws if lengths differ — treat as invalid
      return NextResponse.json({ error: msg, code: "invalid_signature" }, { status: 401 });
    }
  }

  // PayOS success codes: "00" or data.code === "00" etc; also handle mock dev webhook { code: "00" }
  const isPaid = code === "00" || (data as Record<string, unknown>).status === "PAID" || body.desc === "success";
  if (!isPaid && code && code !== "00") {
    // mark cancelled if explicitly failed
    await db.order.updateMany({ where: { payosOrderCode: orderCode }, data: { status: "CANCELLED" } });
    return NextResponse.json({ ok: true, status: "CANCELLED" });
  }

  const order = await db.order.findUnique({ where: { payosOrderCode: orderCode } });
  if (!order) return NextResponse.json({ error: "Đơn hàng không tồn tại.", code: "order_not_found" }, { status: 404 });
  if (order.status === "PAID") return NextResponse.json({ ok: true, alreadyPaid: true, code: "already_paid" }); // idempotent: duplicate webhook is ok

  await db.order.update({ where: { payosOrderCode: orderCode }, data: { status: "PAID", paidAt: new Date() } });
  const currentUser = await db.user.findUnique({ where: { id: order.userId } });
  const base = currentUser?.planExpiresAt && new Date(currentUser.planExpiresAt).getTime() > Date.now() ? new Date(currentUser.planExpiresAt) : new Date();
  const expires = new Date(base);
  expires.setDate(expires.getDate() + 30);
  await db.user.update({ where: { id: order.userId }, data: { plan: "PRO", planExpiresAt: expires } });

  return NextResponse.json({ ok: true, plan: "PRO", expiresAt: expires.toISOString() });
}

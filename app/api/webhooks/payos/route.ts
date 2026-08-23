import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET() {
  // Health: show last 5 orders
  const orders = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 5 });
  return NextResponse.json({ ok: true, orders });
}

export async function POST(req: NextRequest) {
  // PayOS webhook: { code, desc, data: { orderCode, amount, ... }, signature }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data = (body.data ?? body) as Record<string, unknown>;
  const orderCode = String(data.orderCode ?? data.order_code ?? "");
  const code = String(body.code ?? data.code ?? "");
  if (!orderCode) return NextResponse.json({ error: "orderCode missing" }, { status: 400 });

  // Verify signature if present (skip in dev if no checksum)
  const sig = (body.signature as string) ?? (body.checksum as string);
  if (sig && process.env.PAYOS_CHECKSUM_KEY) {
    try {
      const { verifyPayosWebhook } = await import("@/lib/payos");
      const payload = (body.data ?? body) as Record<string, unknown>;
      const ok = verifyPayosWebhook(payload as Record<string, unknown>, sig);
      if (!ok) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
    } catch {}
  }

  // PayOS success codes: "00" or data.code === "00" etc; also handle mock dev webhook { code: "00" }
  const isPaid = code === "00" || (data as Record<string, unknown>).status === "PAID" || body.desc === "success";
  if (!isPaid && code && code !== "00") {
    // mark cancelled if explicitly failed
    await db.order.updateMany({ where: { payosOrderCode: orderCode }, data: { status: "CANCELLED" } });
    return NextResponse.json({ ok: true, status: "CANCELLED" });
  }

  const order = await db.order.findUnique({ where: { payosOrderCode: orderCode } });
  if (!order) return NextResponse.json({ error: "order not found" }, { status: 404 });
  if (order.status === "PAID") return NextResponse.json({ ok: true, alreadyPaid: true });

  await db.order.update({ where: { payosOrderCode: orderCode }, data: { status: "PAID", paidAt: new Date() } });
  const expires = new Date();
  expires.setDate(expires.getDate() + 30);
  await db.user.update({ where: { id: order.userId }, data: { plan: "PRO", planExpiresAt: expires } });

  return NextResponse.json({ ok: true, plan: "PRO", expiresAt: expires.toISOString() });
}

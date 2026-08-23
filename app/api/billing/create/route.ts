import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { createPaymentLink, generateOrderCode, PAYOS_PLAN_AMOUNT, PAYOS_PLAN_DESC } from "@/lib/payos";
import { getQuotaStatus } from "@/lib/quota";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const quota = await getQuotaStatus(user.id, user.plan, user.planExpiresAt);
  const order = await db.order.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ plan: quota.plan, planExpiresAt: user.planExpiresAt, quota, lastOrder: order ? { code: order.payosOrderCode, amount: order.amount, status: order.status, createdAt: order.createdAt } : null });
}

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;

  // If PayOS not configured (dev), return mock checkout so UI still works
  const hasPayos = !!(process.env.PAYOS_CLIENT_ID && process.env.PAYOS_API_KEY && process.env.PAYOS_CHECKSUM_KEY);
  const orderCode = generateOrderCode();

  if (!hasPayos) {
    await db.order.create({ data: { payosOrderCode: String(orderCode), amount: PAYOS_PLAN_AMOUNT, status: "PENDING", userId: user.id } });
    return NextResponse.json({ checkoutUrl: `${origin}/billing?mock_order=${orderCode}`, orderCode, mock: true, message: "PayOS chưa cấu hình — đây là mock. Cấu hình PAYOS_* để thanh toán thật." });
  }

  try {
    const link = await createPaymentLink({
      orderCode,
      amount: PAYOS_PLAN_AMOUNT,
      description: PAYOS_PLAN_DESC,
      returnUrl: `${origin}/billing?orderCode=${orderCode}`,
      cancelUrl: `${origin}/billing?cancelled=1`,
      buyerName: user.name,
      buyerEmail: user.email ?? undefined,
    });
    await db.order.create({ data: { payosOrderCode: String(link.orderCode), amount: PAYOS_PLAN_AMOUNT, status: "PENDING", userId: user.id } });
    return NextResponse.json({ checkoutUrl: link.checkoutUrl, orderCode: link.orderCode, qrCode: link.qrCode });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Tạo link PayOS thất bại" }, { status: 502 });
  }
}

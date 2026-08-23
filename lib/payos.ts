import crypto from "crypto";

export const PAYOS_PLAN_AMOUNT = 199000;
export const PAYOS_PLAN_DESC = "Tony Facebook Tool PRO 1 thang";

type PayosCreateLinkParams = {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  buyerName?: string;
  buyerEmail?: string;
};

type PayosCreateLinkResult = {
  checkoutUrl: string;
  qrCode?: string;
  orderCode: number;
};

function payosHeaders(): Record<string, string> {
  const clientId = process.env.PAYOS_CLIENT_ID;
  const apiKey = process.env.PAYOS_API_KEY;
  if (!clientId || !apiKey) throw new Error("PAYOS_CLIENT_ID/API_KEY not set");
  return { "x-client-id": clientId, "x-api-key": apiKey, "Content-Type": "application/json" };
}

function payosBase(): string {
  return process.env.PAYOS_API_URL ?? "https://api-merchant.payos.vn";
}

function signPayosData(data: Record<string, unknown>): string {
  const key = process.env.PAYOS_CHECKSUM_KEY;
  if (!key) throw new Error("PAYOS_CHECKSUM_KEY not set");
  // PayOS signs sorted key=value joined by &
  const sorted = Object.keys(data)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join("&");
  return crypto.createHmac("sha256", key).update(sorted).digest("hex");
}

export async function createPaymentLink(params: PayosCreateLinkParams): Promise<PayosCreateLinkResult> {
  const payload: Record<string, unknown> = {
    orderCode: params.orderCode,
    amount: params.amount,
    description: params.description.slice(0, 25),
    returnUrl: params.returnUrl,
    cancelUrl: params.cancelUrl,
  };
  if (params.buyerName) payload.buyerName = params.buyerName;
  if (params.buyerEmail) payload.buyerEmail = params.buyerEmail;
  (payload as Record<string, unknown>).signature = signPayosData(payload);

  const res = await fetch(`${payosBase()}/v2/payment-requests`, {
    method: "POST",
    headers: payosHeaders(),
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const json = (await res.json()) as { code: string; desc: string; data?: { checkoutUrl: string; qrCode: string; orderCode: number } };
  if (json.code !== "00" || !json.data) {
    throw new Error(`PayOS createPaymentLink failed: ${json.code} ${json.desc}`);
  }
  return { checkoutUrl: json.data.checkoutUrl, qrCode: json.data.qrCode, orderCode: json.data.orderCode };
}

export function verifyPayosWebhook(data: Record<string, unknown>, signature: string): boolean {
  const key = process.env.PAYOS_CHECKSUM_KEY;
  if (!key) throw new Error("PAYOS_CHECKSUM_KEY not set");
  const expected = signPayosData(data);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateOrderCode(): number {
  // PayOS orderCode: number up to ~ 2^53, use timestamp + random
  return Number(`${Date.now()}${String(Math.floor(Math.random() * 900) + 100)}`.slice(-10));
}

"use client";
import { useEffect, useState } from "react";

export default function BillingClient() {
  const [data, setData] = useState<{ plan: string; quota?: { count: number; limit: number | null; remaining: number | null; period: string }; planExpiresAt?: string | null; lastOrder?: { code: string; status: string } | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const r = await fetch("/api/billing/create", { cache: "no-store" });
    const j = await r.json();
    if (r.ok) setData(j);
  }
  useEffect(() => { load(); }, []);

  async function pay() {
    setLoading(true); setErr(null);
    try {
      const r = await fetch("/api/billing/create", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "PayOS failed");
      if (j.checkoutUrl) window.location.href = j.checkoutUrl;
    } catch (e) { setErr(e instanceof Error ? e.message : "Lỗi tạo link thanh toán"); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      {data && (
        <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Gói hiện tại</p>
          <p className="font-display text-[27px] font-bold">{data.plan === "PRO" ? "PRO" : "Miễn phí"} {data.planExpiresAt ? <span className="text-[13px] font-normal text-[var(--color-iron)]">· hết hạn {new Date(data.planExpiresAt).toLocaleDateString("vi-VN")}</span> : null}</p>
          {data.quota && <p className="text-[13px] text-[var(--color-iron)]">{data.quota.limit ? `Đã dùng ${data.quota.count}/${data.quota.limit} bài trong tháng · còn ${data.quota.remaining}` : `Đã đăng ${data.quota.count} bài trong tháng · không giới hạn với PRO`}</p>}
          {data.lastOrder && <p className="text-[12px] text-[var(--color-pebble)]">Đơn hàng gần nhất {data.lastOrder.code} · {data.lastOrder.status}</p>}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-[20px] bg-[var(--color-warm-canvas)] border border-[var(--color-mist-gray)] p-6">
          <span className="inline-flex rounded-full bg-white border border-[var(--color-mist-gray)] px-3 py-1 text-[12px] font-medium">Miễn phí</span>
          <p className="font-display mt-3 text-[32px] font-extrabold">0đ</p>
          <p className="text-[13px] text-[var(--color-iron)]">30 bài/tháng · 1–2 Page · văn bản + 1 ảnh</p>
          <ul className="mt-3 text-[13px] space-y-1"><li>✓ Xem & lọc bài viết</li><li>✓ Đăng bài kèm 1 ảnh</li><li className="text-[var(--color-iron)]">— Nhiều ảnh, hẹn giờ & thống kê dành cho PRO</li></ul>
        </div>
        <div className="rounded-[20px] bg-[var(--color-deep-navy)] text-white p-6 border border-[var(--color-deep-navy)]">
          <span className="inline-flex rounded-full bg-white text-[var(--color-deep-navy)] px-3 py-1 text-[12px] font-medium">PRO · 199.000đ/tháng</span>
          <p className="font-display mt-3 text-[32px] font-extrabold">199.000đ</p>
          <p className="text-[13px] text-white/70">Không giới hạn · nhiều ảnh & hẹn giờ · xem thống kê</p>
          <button onClick={pay} disabled={loading} className="mt-4 w-full rounded-[8px] bg-white text-[var(--color-deep-navy)] text-[14px] font-medium py-2.5 disabled:opacity-50">{loading ? "Đang tạo link…" : "Thanh toán với PayOS"}</button>
          {err && <p className="mt-2 text-[12px] text-[#ffd9cc]">{err}</p>}
          <p className="mt-2 text-[11px] text-white/60">Thanh toán thành công, gói PRO được kích hoạt ngay trong 30 ngày.</p>
        </div>
      </div>
    </div>
  );
}

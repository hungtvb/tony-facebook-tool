"use client";
import { useCallback, useEffect, useState } from "react";

type Point = { date: string; impressions: number; engaged: number; engagements: number };

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <div className="h-16 bg-[var(--color-warm-canvas)] rounded-[12px] flex items-center justify-center text-[11px] text-[var(--color-iron)]">Chưa đủ dữ liệu để hiển thị</div>;
  const max = Math.max(...data, 1);
  const w = 320;
  const h = 64;
  const pad = 6;
  const step = (w - pad * 2) / (data.length - 1);
  const points = data.map((v, i) => `${pad + i * step},${h - pad - (v / max) * (h - pad * 2)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-16">
      <polyline fill="none" stroke={color} strokeWidth={2} points={points} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((v, i) => (
        <circle key={i} cx={pad + i * step} cy={h - pad - (v / max) * (h - pad * 2)} r={2.5} fill={color} />
      ))}
    </svg>
  );
}

export default function InsightsClient({ pageId }: { pageId: string }) {
  const [period, setPeriod] = useState<"7d" | "28d">("7d");
  const [data, setData] = useState<{ chart: Point[]; totals: { impressions: number; engaged: number; engagements: number } } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (p: "7d" | "28d", signal?: AbortSignal) => {
    setLoading(true); setErr(null);
    try {
      const r = await fetch(`/api/pages/${pageId}/insights?period=${p}`, { cache: "no-store", signal });
      const j = await r.json();
      if (r.status === 402) { setErr(j.error ?? "Thống kê chỉ dành cho gói PRO — hãy nâng cấp để xem."); setData(null); return; }
      if (r.status === 403) { setErr(j.error ?? "Cần Facebook phê duyệt quyền xem thống kê."); setData(null); return; }
      if (r.status === 429) { setErr(j.error ?? "Facebook đang giới hạn tần suất — thử lại sau."); setData(null); return; }
      if (!r.ok) throw new Error(j.error ?? "load failed");
      const chart: Point[] = j.chart ?? [];
      setData({ chart, totals: j.totals ?? { impressions: 0, engaged: 0, engagements: 0 } });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setErr(e instanceof Error ? e.message : "Lỗi tải insights");
    } finally { setLoading(false); }
  }, [pageId]);

  useEffect(() => {
    const ac = new AbortController();
    load(period, ac.signal);
    return () => ac.abort();
  }, [load, period]);

  if (err) {
    return (
      <div className="rounded-[20px] bg-white border border-[#ffd9cc] p-6">
        <p className="text-[14px] font-medium text-[#772914]">{err}</p>
        <a href="/billing" className="mt-3 inline-flex rounded-[8px] bg-[var(--color-deep-navy)] text-white text-[13px] font-medium px-4 py-2">Nâng cấp PRO — 199.000đ/tháng</a>
        <p className="mt-3 text-[11px] text-[var(--color-pebble)]">Cần kết nối Page và được Facebook phê duyệt quyền xem thống kê.</p>
      </div>
    );
  }

  const isEmpty = !loading && !err && data && data.chart.length === 0;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["7d", "28d"] as const).map((p) => (
          <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-4 py-1.5 text-[13px] font-medium border ${period === p ? "bg-black text-white border-black" : "bg-white border-[var(--color-mist-gray)] text-[var(--color-iron)]"}`}>{p === "7d" ? "7 ngày" : "28 ngày"}</button>
        ))}
        <span className="ml-auto text-[12px] text-[var(--color-iron)] self-center">{loading ? "Đang tải…" : data ? `${data.chart.length} điểm` : ""}</span>
      </div>

      {isEmpty && (
        <div className="rounded-[20px] bg-white border border-dashed border-[var(--color-mist-gray)] p-8 text-center">
          <p className="text-[14px] font-medium">Chưa có dữ liệu thống kê</p>
          <p className="mt-1 text-[13px] text-[var(--color-iron)]">Page mới hoặc chưa có hoạt động — cần khoảng 7 ngày để có dữ liệu.</p>
        </div>
      )}
      {data && !isEmpty && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Lượt hiển thị</p>
              <p className="font-display text-[27px] font-bold">{data.totals.impressions.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.impressions)} color="#0f1c41" />
            </div>
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Người tương tác</p>
              <p className="font-display text-[27px] font-bold">{data.totals.engaged.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.engaged)} color="#38296c" />
            </div>
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Tương tác bài viết</p>
              <p className="font-display text-[27px] font-bold">{data.totals.engagements.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.engagements)} color="#004d60" />
            </div>
          </div>

          <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4 overflow-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-[var(--color-iron)]"><th className="py-2">Ngày</th><th>Hiển thị</th><th>Người tương tác</th><th>Tương tác</th></tr></thead>
              <tbody>{data.chart.map((r) => <tr key={r.date} className="border-t border-[var(--color-mist-gray)]"><td className="py-2 font-mono text-[12px]">{r.date}</td><td>{r.impressions}</td><td>{r.engaged}</td><td>{r.engagements}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

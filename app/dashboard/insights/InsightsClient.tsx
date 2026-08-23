"use client";
import { useEffect, useState } from "react";

type Point = { date: string; impressions: number; engaged: number; engagements: number };

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <div className="h-16 bg-[var(--color-warm-canvas)] rounded-[12px] flex items-center justify-center text-[11px] text-[var(--color-iron)]">Không đủ dữ liệu</div>;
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

  async function load(p: "7d" | "28d") {
    setLoading(true); setErr(null);
    try {
      const r = await fetch(`/api/pages/${pageId}/insights?period=${p}`, { cache: "no-store" });
      const j = await r.json();
      if (r.status === 402) { setErr(j.error ?? "Cần PRO để xem Insights"); setData(null); return; }
      if (!r.ok) throw new Error(j.error ?? "load failed");
      setData({ chart: j.chart ?? [], totals: j.totals ?? { impressions: 0, engaged: 0, engagements: 0 } });
    } catch (e) { setErr(e instanceof Error ? e.message : "Lỗi tải insights"); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(period); }, [pageId, period]);

  if (err) {
    return (
      <div className="rounded-[20px] bg-white border border-[#ffd9cc] p-6">
        <p className="text-[14px] font-medium text-[#772914]">{err}</p>
        <a href="/billing" className="mt-3 inline-flex rounded-[8px] bg-[var(--color-deep-navy)] text-white text-[13px] font-medium px-4 py-2">Nâng cấp PRO 199k/th</a>
        <pre className="mt-3 text-[11px] text-[var(--color-pebble)]">Tip: Graph API cần quyền read_insights + app review.</pre>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["7d", "28d"] as const).map((p) => (
          <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-4 py-1.5 text-[13px] font-medium border ${period === p ? "bg-black text-white border-black" : "bg-white border-[var(--color-mist-gray)] text-[var(--color-iron)]"}`}>{p === "7d" ? "7 ngày" : "28 ngày"}</button>
        ))}
        <span className="ml-auto text-[12px] text-[var(--color-iron)] self-center">{loading ? "Đang tải…" : data ? `${data.chart.length} điểm` : ""}</span>
      </div>

      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Impressions</p>
              <p className="font-display text-[27px] font-bold">{data.totals.impressions.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.impressions)} color="#0f1c41" />
            </div>
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Engaged users</p>
              <p className="font-display text-[27px] font-bold">{data.totals.engaged.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.engaged)} color="#38296c" />
            </div>
            <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-iron)]">Post engagements</p>
              <p className="font-display text-[27px] font-bold">{data.totals.engagements.toLocaleString("vi-VN")}</p>
              <Sparkline data={data.chart.map((c) => c.engagements)} color="#004d60" />
            </div>
          </div>

          <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4 overflow-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-[var(--color-iron)]"><th className="py-2">Ngày</th><th>Impressions</th><th>Engaged</th><th>Engagements</th></tr></thead>
              <tbody>{data.chart.map((r) => <tr key={r.date} className="border-t border-[var(--color-mist-gray)]"><td className="py-2 font-mono text-[12px]">{r.date}</td><td>{r.impressions}</td><td>{r.engaged}</td><td>{r.engagements}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

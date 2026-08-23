"use client";
import { useEffect, useState } from "react";

type BulkRow = { message?: string; link?: string; scheduled_at?: string };

export default function BulkClient({ pageId }: { pageId: string }) {
  const [rows, setRows] = useState<BulkRow[]>([{ message: "", scheduled_at: "" }]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ imported: number; failed: number; results: Array<{ index: number; ok: boolean; error?: string }> } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [queue, setQueue] = useState<Array<{ id: string; message: string | null; scheduledAt: string; status: string }>>([]);

  async function loadQueue() {
    try {
      const r = await fetch(`/api/pages/${pageId}/bulk`, { cache: "no-store" });
      const j = await r.json();
      if (r.ok) setQueue(j.rows ?? []);
    } catch {}
  }
  useEffect(() => { loadQueue(); }, [pageId]);

  function parseCsv(text: string): BulkRow[] {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length === 0) return [];
    const header = lines[0].toLowerCase();
    const hasHeader = header.includes("message") || header.includes("scheduled");
    const dataLines = hasHeader ? lines.slice(1) : lines;
    return dataLines.map((line) => {
      // naive CSV: split by comma not in quotes
      const parts: string[] = [];
      let cur = ""; let inQ = false;
      for (const ch of line) {
        if (ch === '"') inQ = !inQ;
        else if (ch === ',' && !inQ) { parts.push(cur.trim().replace(/^"|"$/g, "")); cur = ""; }
        else cur += ch;
      }
      parts.push(cur.trim().replace(/^"|"$/g, ""));
      // assume: message, link, scheduled_at
      return { message: parts[0] ?? "", link: parts[1] || undefined, scheduled_at: parts[2] ?? "" };
    });
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    const text = await f.text();
    try {
      const parsed = parseCsv(text);
      if (parsed.length === 0) { setErr("CSV rỗng hoặc sai định dạng."); return; }
      if (parsed.length > 100) { setErr("Tối đa 100 dòng."); return; }
      setRows(parsed);
      setErr(null);
    } catch (ex) { setErr(ex instanceof Error ? ex.message : "Lỗi đọc CSV"); }
    e.target.value = "";
  }

  function addRow() { if (rows.length < 100) setRows((p) => [...p, { message: "", scheduled_at: "" }]); }
  function removeRow(i: number) { setRows((p) => p.filter((_, idx) => idx !== i)); }

  async function submit() {
    setErr(null); setResult(null);
    if (rows.length === 0) { setErr("Thêm ít nhất 1 dòng."); return; }
    setLoading(true);
    try {
      const payload = rows.map((r) => ({ message: r.message, link: r.link, scheduled_at: r.scheduled_at }));
      const r = await fetch(`/api/pages/${pageId}/bulk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: payload }) });
      const j = await r.json();
      if (r.status === 402) { setErr(j.error ?? "Cần PRO."); return; }
      if (!r.ok && !j.results) throw new Error(j.error ?? "Import thất bại");
      setResult(j);
      await loadQueue();
    } catch (e) { setErr(e instanceof Error ? e.message : "Lỗi import"); } finally { setLoading(false); }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
        <h2 className="text-[14px] font-semibold">Bulk Import — hẹn giờ hàng loạt (PRO)</h2>
        <p className="text-[12px] text-[var(--color-iron)] mt-1">CSV: <code className="bg-[var(--color-warm-canvas)] px-1 rounded">message,link,scheduled_at</code> — scheduled_at là ISO (VD 2026-09-01T10:00:00) hoặc unix sec. Tối đa 100 dòng.</p>

        <div className="mt-4 flex gap-2 flex-wrap">
          <label className="rounded-[8px] border border-dashed border-[var(--color-mist-gray)] px-4 py-2 text-[13px] cursor-pointer hover:bg-[var(--color-warm-canvas)]">
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} /> Chọn CSV {fileName ? `· ${fileName}` : ""}
          </label>
          <a href="data:text/csv;charset=utf-8,message%2Clink%2Cscheduled_at%0A%22Hello%22%2C%2C2026-09-01T10%3A00%3A00%0A" download="bulk-template.csv" className="rounded-[8px] border border-[var(--color-mist-gray)] px-4 py-2 text-[13px]">Tải template</a>
        </div>

        <div className="mt-4 space-y-2 max-h-[320px] overflow-auto">
          {rows.map((r, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-[11px] w-6 text-[var(--color-pebble)]">{i + 1}</span>
              <input value={r.message ?? ""} onChange={(e) => setRows((p) => p.map((x, idx) => idx === i ? { ...x, message: e.target.value } : x))} placeholder="Nội dung" className="flex-1 rounded-[8px] border border-[var(--color-mist-gray)] px-2 py-1.5 text-[13px]" />
              <input value={r.scheduled_at ?? ""} onChange={(e) => setRows((p) => p.map((x, idx) => idx === i ? { ...x, scheduled_at: e.target.value } : x))} placeholder="2026-09-01T10:00" className="w-[200px] rounded-[8px] border border-[var(--color-mist-gray)] px-2 py-1.5 text-[13px]" />
              <button onClick={() => removeRow(i)} className="text-[12px] border rounded-[8px] px-2 py-1">Xóa</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={addRow} disabled={rows.length >= 100} className="rounded-[8px] border border-[var(--color-mist-gray)] px-3 py-1.5 text-[13px] disabled:opacity-40">+ Thêm dòng</button>
          <button onClick={submit} disabled={loading} className="rounded-[8px] bg-black text-white px-4 py-1.5 text-[13px] disabled:opacity-40">{loading ? "Đang import…" : `Import ${rows.length} dòng`}</button>
        </div>
        {err && <div role="alert" className="mt-3 rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-3 py-2 text-[13px] text-[#772914]">{err}</div>}
        {result && (
          <div className="mt-3 rounded-[12px] border border-[var(--color-mist-gray)] p-3 text-[13px]">
            <p><b>{result.imported}</b> OK · <b>{result.failed}</b> lỗi {result.failed > 0 && <span className="text-[#772914]">(dòng lỗi vẫn giữ, dòng OK đã vào hàng đợi)</span>}</p>
            {result.results.filter((r) => !r.ok).slice(0, 5).map((r) => <p key={r.index} className="text-[12px] text-[#772914]">Dòng {r.index + 1}: {r.error}</p>)}
          </div>
        )}
      </div>

      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
        <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">Hàng đợi ({queue.length})</h3><button onClick={loadQueue} className="text-[12px] border rounded-[8px] px-2 py-1">Làm mới</button></div>
        {queue.length === 0 ? <p className="text-[13px] text-[var(--color-iron)] mt-2">Chưa có lịch nào.</p> : (
          <div className="mt-2 space-y-1 max-h-[300px] overflow-auto">
            {queue.map((q) => (
              <div key={q.id} className="flex items-center gap-2 text-[12px] border border-[var(--color-mist-gray)] rounded-[8px] px-2 py-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${q.status === "PUBLISHED" ? "bg-green-100" : q.status === "FAILED" ? "bg-red-100" : q.status === "CANCELLED" ? "bg-gray-100" : "bg-amber-100"}`}>{q.status}</span>
                <span className="truncate flex-1">{q.message?.slice(0, 40) ?? "(link)"} · {new Date(q.scheduledAt).toLocaleString("vi-VN")}</span>
                {q.status === "PENDING" && <button onClick={async () => { await fetch(`/api/pages/${pageId}/bulk?id=${q.id}`, { method: "DELETE" }); await loadQueue(); }} className="text-[11px] border rounded px-1.5 py-0.5">Hủy</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

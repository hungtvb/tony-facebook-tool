"use client";
import { useEffect, useState } from "react";

type FileItem = { file: File; preview: string; b64: string };

export default function ComposerClient({ pageId }: { pageId: string }) {
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [link, setLink] = useState("");
  const [scheduleAt, setScheduleAt] = useState("");
  const [pro, setPro] = useState(false);
  const [quota, setQuota] = useState<{ count: number; limit: number | null; remaining: number | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/pages/${pageId}/composer`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.quota) setQuota({ count: j.quota.count, limit: j.quota.limit, remaining: j.quota.limit ? j.quota.limit - j.quota.count : null });
        if (j.pro) setPro(true);
      })
      .catch(() => {});
  }, [pageId]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    const next: FileItem[] = [];
    const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    for (const f of list.slice(0, 10 - files.length)) {
      if (!ALLOWED.includes(f.type)) { setErr(`"${f.name}": định dạng không hỗ trợ — chỉ JPEG/PNG/WebP/GIF.`); continue; }
      if (f.size > 8 * 1024 * 1024) { setErr(`"${f.name}": quá lớn (tối đa 8MB).`); continue; }
      const buf = await f.arrayBuffer();
      const b64 = `data:${f.type};base64,${Buffer.from(buf).toString("base64")}`;
      next.push({ file: f, preview: URL.createObjectURL(f), b64 });
    }
    setFiles((prev) => [...prev, ...next]);
    e.target.value = "";
  }

  function removeAt(i: number) {
    setFiles((prev) => {
      const c = [...prev];
      URL.revokeObjectURL(c[i].preview);
      c.splice(i, 1);
      return c;
    });
  }

  async function submit() {
    setErr(null);
    setResult(null);
    const msg = message.trim();
    if (!msg && files.length === 0 && !link.trim()) { setErr("Nhập nội dung, chọn ảnh hoặc dán link."); return; }
    if (files.length > 1 && !pro) { setErr("Đăng nhiều ảnh chỉ dành cho gói PRO. Hãy nâng cấp để đăng 2–10 ảnh."); return; }
    let scheduled_publish_time: number | undefined;
    if (scheduleAt) {
      if (!pro) { setErr("Hẹn giờ đăng bài chỉ dành cho gói PRO."); return; }
      const d = new Date(scheduleAt);
      if (isNaN(d.getTime())) { setErr("Ngày hẹn giờ không hợp lệ."); return; }
      scheduled_publish_time = Math.floor(d.getTime() / 1000);
      const now = Math.floor(Date.now() / 1000);
      if (scheduled_publish_time < now + 600 || scheduled_publish_time > now + 75 * 86400) {
        setErr("Hẹn giờ phải 10 phút → 75 ngày từ bây giờ.");
        return;
      }
    }
    setLoading(true);
    try {
      const body: Record<string, unknown> = {};
      if (msg) body.message = msg;
      if (link.trim()) body.link = link.trim();
      if (files.length === 1) body.imageBase64 = files[0].b64;
      if (files.length > 1) body.imagesBase64 = files.map((f) => f.b64);
      if (scheduled_publish_time) body.scheduled_publish_time = scheduled_publish_time;
      const r = await fetch(`/api/pages/${pageId}/composer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (r.status === 402) { setErr(j.error ?? "Cần PRO hoặc đã hết quota."); return; }
      if (!r.ok) throw new Error(j.error ?? "Đăng bài thất bại");
      setResult(j.scheduled ? `Đã hẹn lịch đăng bài.` : `Đã đăng bài thành công.`);
      setMessage(""); setLink(""); setScheduleAt("");
      setFiles((prev) => { prev.forEach((f) => URL.revokeObjectURL(f.preview)); return []; });
      const q = await fetch(`/api/pages/${pageId}/composer`).then((x) => x.json()).catch(() => null);
      if (q?.quota) setQuota({ count: q.quota.count, limit: q.quota.limit, remaining: q.quota.limit ? q.quota.limit - q.quota.count : null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi đăng bài");
    } finally {
      setLoading(false);
    }
  }

  const remaining = quota?.remaining;
  const isExhausted = quota?.limit != null && (remaining ?? 0) <= 0;

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-[14px] font-semibold">Soạn bài</h2>
          <div className="flex items-center gap-2">
            {pro ? <span className="rounded-full bg-[var(--color-deep-navy)] text-white px-3 py-1 text-[11px] font-semibold">PRO</span> : <span className="rounded-full bg-white border border-[var(--color-mist-gray)] px-3 py-1 text-[11px]">Miễn phí</span>}
            {quota && <span className={`rounded-full px-3 py-1 text-[12px] font-medium border ${isExhausted ? "bg-[#fff1ec] border-[#ffd9cc] text-[#772914]" : "bg-[var(--color-warm-canvas)] border-[var(--color-mist-gray)] text-[var(--color-iron)]"}`}>{quota.limit ? `${quota.count}/${quota.limit} · còn ${remaining}` : `Đã đăng ${quota.count} tháng này`}</span>}
          </div>
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Bạn đang nghĩ gì?"
          rows={4}
          className="mt-4 w-full rounded-[12px] border border-[var(--color-mist-gray)] bg-[var(--color-warm-canvas)] px-3 py-2 text-[14px] outline-none focus:border-[var(--color-deep-navy)] resize-y"
        />

        <div className="mt-4 flex flex-wrap gap-2">
          <label className={`inline-flex items-center gap-2 rounded-[8px] border border-dashed px-4 py-2 text-[13px] font-medium cursor-pointer ${files.length >= 10 ? "opacity-40 pointer-events-none" : "border-[var(--color-mist-gray)] hover:bg-[var(--color-warm-canvas)]"}`}>
            <input type="file" accept="image/*" multiple className="hidden" onChange={onPick} disabled={files.length >= 10} />
            {files.length === 0 ? "Chọn ảnh (Miễn phí 1 ảnh, PRO tối đa 10)" : `Thêm ảnh (${files.length}/10)`}
          </label>
          {files.length > 0 && files.length > 1 && !pro && <span className="inline-flex items-center rounded-full bg-[#fff1ec] border border-[#ffd9cc] px-3 py-1 text-[11px] text-[#772914]">Nhiều ảnh chỉ dành cho PRO — hãy nâng cấp</span>}
        </div>

        {files.length > 0 && (
          <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
            {files.map((f, i) => (
              <div key={i} className="relative rounded-[12px] overflow-hidden border border-[var(--color-mist-gray)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.preview} alt="" className="h-28 w-full object-cover" />
                <button onClick={() => removeAt(i)} className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/70 text-white text-[11px] flex items-center justify-center">✕</button>
                <span className="absolute bottom-1 left-1 rounded-full bg-black/60 text-white text-[10px] px-1.5 py-0.5">{f.file.name.slice(0, 14)}</span>
              </div>
            ))}
          </div>
        )}

        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link (tùy chọn, VD https://...)"
          className="mt-4 w-full rounded-[12px] border border-[var(--color-mist-gray)] bg-white px-3 py-2 text-[14px] outline-none focus:border-[var(--color-deep-navy)]"
        />

        <div className="mt-4 rounded-[12px] border border-[var(--color-mist-gray)] bg-[var(--color-warm-canvas)] p-3">
          <label className="text-[12px] font-semibold flex items-center gap-2">Hẹn giờ đăng <span className="font-normal text-[var(--color-iron)]">PRO · 10 phút – 75 ngày</span></label>
          <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className="mt-2 w-full rounded-[8px] border border-[var(--color-mist-gray)] bg-white px-3 py-2 text-[13px]" />
          {          <p className="mt-2 text-[11px] text-[var(--color-pebble)]">Chọn theo giờ địa phương. Tối thiểu 10 phút, tối đa 75 ngày kể từ bây giờ.</p>
          {scheduleAt && (() => {
            const d = new Date(scheduleAt);
            if (isNaN(d.getTime())) return <p className="mt-1 text-[11px] text-[#772914]">Ngày không hợp lệ.</p>;
            const diffMin = Math.round((d.getTime() - Date.now()) / 60000);
            if (diffMin < 10) return <p className="mt-1 text-[11px] text-[#772914]">Còn {diffMin} phút — cần ít nhất 10 phút.</p>;
            if (diffMin > 75 * 1440) return <p className="mt-1 text-[11px] text-[#772914]">Vượt quá 75 ngày.</p>;
            return <p className="mt-1 text-[11px] text-[#1b5e20]">Sẽ đăng lúc {d.toLocaleString("vi-VN")} (còn ~{diffMin < 1440 ? `${diffMin} phút` : `${Math.round(diffMin/1440)} ngày`}).</p>;
          })()}
          {!pro && scheduleAt && <p className="mt-1 text-[11px] text-[#772914]">Hẹn giờ chỉ dành cho gói PRO — hãy nâng cấp.</p>}
        </div>

        {err && <div className="mt-4 rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-4 py-3 text-[13px] text-[#772914]">{err}</div>}
        {result && <div className="mt-4 rounded-[12px] bg-[#e8f5e9] border border-[#c8e6c9] px-4 py-3 text-[13px] text-[#1b5e20]">{result}</div>}

        <div className="mt-4 flex gap-2">
          <button onClick={submit} disabled={loading || isExhausted} className="rounded-[8px] bg-black text-white text-[14px] font-medium px-5 py-2.5 disabled:opacity-40 hover:bg-[var(--color-deep-navy)]">
            {loading ? "Đang xử lý…" : scheduleAt ? "Hẹn giờ đăng" : "Đăng bài"}
          </button>
          {(isExhausted || (!pro && (files.length > 1 || !!scheduleAt))) && <a href="/billing" className="rounded-[8px] bg-[var(--color-deep-navy)] text-white text-[14px] font-medium px-5 py-2.5 inline-flex items-center">Nâng cấp PRO — 199.000đ/tháng</a>}
        </div>
        <p className="mt-3 text-[11px] text-[var(--color-pebble)]">Miễn phí: 30 bài/tháng, 1 ảnh/bài. PRO: tối đa 10 ảnh, hẹn giờ và xem thống kê.</p>
      </div>
    </div>
  );
}

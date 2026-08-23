"use client";
import { useEffect, useState } from "react";

export default function ComposerClient({ pageId }: { pageId: string }) {
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ count: number; limit: number | null; remaining: number | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/pages/${pageId}/composer`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.quota) setQuota({ count: j.quota.count, limit: j.quota.limit, remaining: j.quota.limit ? j.quota.limit - j.quota.count : null });
      })
      .catch(() => {});
  }, [pageId]);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit() {
    setErr(null);
    setResult(null);
    const msg = message.trim();
    if (!msg && !file) { setErr("Nhập nội dung hoặc chọn 1 ảnh."); return; }
    setLoading(true);
    try {
      let imageBase64: string | undefined;
      if (file) {
        const buf = await file.arrayBuffer();
        const b64 = Buffer.from(buf).toString("base64");
        imageBase64 = `data:${file.type};base64,${b64}`;
      }
      const r = await fetch(`/api/pages/${pageId}/composer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg || undefined, imageBase64 }),
      });
      const j = await r.json();
      if (r.status === 402) {
        setErr(j.error ?? "Đã hết quota FREE 30/tháng — nâng cấp PRO để đăng tiếp.");
        return;
      }
      if (!r.ok) throw new Error(j.error ?? "Đăng bài thất bại");
      setResult(`Đã đăng! ID: ${j.id}`);
      setMessage("");
      setFile(null);
      // refresh quota
      const q = await fetch(`/api/pages/${pageId}/composer`).then((x) => x.json()).catch(() => null);
      if (q?.quota) setQuota({ count: q.quota.count, limit: q.quota.limit, remaining: q.quota.limit ? q.quota.limit - q.quota.count : null });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi đăng bài");
    } finally {
      setLoading(false);
    }
  }

  const remaining = quota?.remaining;
  const isFreeAndExhausted = quota?.limit != null && (remaining ?? 0) <= 0;

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">Soạn bài mới</h2>
          {quota && (
            <span className={`rounded-full px-3 py-1 text-[12px] font-medium border ${isFreeAndExhausted ? "bg-[#fff1ec] border-[#ffd9cc] text-[#772914]" : "bg-[var(--color-warm-canvas)] border-[var(--color-mist-gray)] text-[var(--color-iron)]"}`}>
              FREE: {quota.count}/{quota.limit} · còn {remaining} bài tháng này
            </span>
          )}
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Bạn đang nghĩ gì? (text + 1 ảnh FREE)"
          rows={4}
          className="mt-4 w-full rounded-[12px] border border-[var(--color-mist-gray)] bg-[var(--color-warm-canvas)] px-3 py-2 text-[14px] outline-none focus:border-[var(--color-deep-navy)] resize-y"
        />

        <div className="mt-4">
          <label className="inline-flex items-center gap-2 rounded-[8px] border border-dashed border-[var(--color-mist-gray)] px-4 py-2 text-[13px] font-medium cursor-pointer hover:bg-[var(--color-warm-canvas)]">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file ? file.name : "Chọn 1 ảnh (FREE) — bỏ trống nếu chỉ đăng text"}
          </label>
          {file && (
            <button onClick={() => setFile(null)} className="ml-2 text-[12px] text-[var(--color-iron)] underline">Xóa ảnh</button>
          )}
        </div>

        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="preview" className="mt-4 rounded-[12px] max-h-[320px] w-auto border border-[var(--color-mist-gray)]" />
        )}

        {err && <div className="mt-4 rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-4 py-3 text-[13px] text-[#772914]">{err}</div>}
        {result && <div className="mt-4 rounded-[12px] bg-[#e8f5e9] border border-[#c8e6c9] px-4 py-3 text-[13px] text-[#1b5e20]">{result}</div>}

        <div className="mt-4 flex gap-2">
          <button
            onClick={submit}
            disabled={loading || isFreeAndExhausted}
            className="rounded-[8px] bg-black text-white text-[14px] font-medium px-5 py-2.5 disabled:opacity-40 hover:bg-[var(--color-deep-navy)]"
          >
            {loading ? "Đang đăng…" : "Đăng bài"}
          </button>
          {isFreeAndExhausted && (
            <a href="/billing" className="rounded-[8px] bg-[var(--color-deep-navy)] text-white text-[14px] font-medium px-5 py-2.5 inline-flex items-center">
              Nâng cấp PRO 199k/th
            </a>
          )}
        </div>
        <p className="mt-3 text-[11px] text-[var(--color-pebble)]">FREE: text + 1 ảnh, 30 bài/tháng (paywall cứng 402). Multi/video/hẹn giờ ở T3.2 (PRO).</p>
      </div>
    </div>
  );
}

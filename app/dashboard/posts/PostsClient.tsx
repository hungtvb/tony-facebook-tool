"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Post = {
  id: string;
  message?: string;
  story?: string;
  created_time: string;
  full_picture?: string;
  permalink_url?: string;
  type?: string;
  status_type?: string;
};

const FILTERS = [
  { v: "all", l: "Tất cả" },
  { v: "photo", l: "Ảnh" },
  { v: "video", l: "Video" },
  { v: "link", l: "Link" },
] as const;

export default function PostsClient({ pageId }: { pageId: string }) {
  const [q, setQ] = useState("");
  const [qDebounced, setQDebounced] = useState("");
  const [type, setType] = useState<string>("all");
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursors, setCursors] = useState<{ after?: string; before?: string }>({});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [errCode, setErrCode] = useState<string | null>(null);
  const [detail, setDetail] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [hadPosts, setHadPosts] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim().slice(0, 120)), 400);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async (opts: { after?: string; before?: string } = {}) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    setErr(null);
    setErrCode(null);
    try {
      const url = new URL(`/api/pages/${pageId}/posts`, window.location.origin);
      url.searchParams.set("limit", "12");
      url.searchParams.set("type", type);
      if (qDebounced) url.searchParams.set("q", qDebounced);
      if (opts.after) url.searchParams.set("after", opts.after);
      if (opts.before) url.searchParams.set("before", opts.before);
      const r = await fetch(url.toString(), { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (reqId !== reqIdRef.current) return; // stale response
      if (!r.ok) {
        const msg: string = j.error ?? "load failed";
        const code: string | null = j.code ?? null;
        throw Object.assign(new Error(msg), { code });
      }
      const data: Post[] = j.data ?? [];
      setPosts(data);
      setCursors(j.paging?.cursors ?? {});
      if (data.length > 0) setHadPosts(true);
    } catch (e) {
      if (reqId !== reqIdRef.current) return;
      const err = e as Error & { code?: string };
      setErr(err.message || "Lỗi tải bài viết");
      setErrCode(err.code ?? null);
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [pageId, qDebounced, type]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") setDetail(null); }
    if (detail) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  async function openDetail(id: string) {
    try {
      const r = await fetch(`/api/pages/${pageId}/posts/${encodeURIComponent(id)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "detail failed");
      setDetail(j);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi xem chi tiết");
      setErrCode(null);
    }
  }

  async function del(id: string) {
    if (!confirm("Xóa bài này khỏi Page? Thao tác không thể hoàn tác.")) return;
    setDeleting(id);
    try {
      const r = await fetch(`/api/pages/${pageId}/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "delete failed");
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setDetail(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi xóa");
      setErrCode(null);
    } finally {
      setDeleting(null);
    }
  }

  const isFiltered = qDebounced !== "" || type !== "all";
  const showEmptyFiltered = !loading && posts.length === 0 && isFiltered && !err;
  const showEmptyNoPosts = !loading && posts.length === 0 && !isFiltered && !hadPosts && !err;

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 120))}
          placeholder="Tìm theo nội dung bài viết…"
          maxLength={120}
          className="flex-1 rounded-[12px] border border-[var(--color-mist-gray)] bg-[var(--color-warm-canvas)] px-3 py-2 text-[14px] outline-none focus:border-[var(--color-deep-navy)]"
        />
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.v}
              onClick={() => setType(f.v)}
              aria-pressed={type === f.v}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium border ${type === f.v ? "bg-[var(--color-ink-black)] text-white border-[var(--color-ink-black)]" : "bg-white border-[var(--color-mist-gray)] text-[var(--color-iron)] hover:text-[var(--color-ink-black)]"}`}
            >
              {f.l}
            </button>
          ))}
        </div>
      </div>

      {err && (
        <div className="rounded-[12px] border px-4 py-3 text-[13px] flex items-center justify-between gap-3" style={{ background: errCode === "rate_limited" ? "#fffbeb" : "#fff1ec", borderColor: errCode === "rate_limited" ? "#fde68a" : "#ffd9cc", color: errCode === "rate_limited" ? "#92400e" : "#772914" }}>
          <span>{err}</span>
          <button onClick={() => load()} className="shrink-0 rounded-[8px] bg-white border px-3 py-1 text-[12px] font-medium" style={{ borderColor: errCode === "rate_limited" ? "#fde68a" : "#ffd9cc" }}>
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true" aria-label="Đang tải">
          {[0,1,2,3,4,5].map((i) => (
            <div key={i} className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] overflow-hidden animate-pulse">
              <div className="h-40 bg-[var(--color-warm-canvas)]" />
              <div className="p-4 space-y-2"><div className="h-3 bg-[var(--color-warm-canvas)] rounded" /><div className="h-3 bg-[var(--color-warm-canvas)] rounded w-3/4" /></div>
            </div>
          ))}
        </div>
      ) : showEmptyNoPosts ? (
        <div className="rounded-[20px] bg-white border border-dashed border-[var(--color-mist-gray)] p-8 text-center">
          <p className="text-[14px] font-medium">Chưa có bài viết nào</p>
          <p className="mt-1 text-[13px] text-[var(--color-iron)]">Page này chưa có bài nào. Hãy tạo bài đầu tiên.</p>
          <a href="/dashboard/composer" className="mt-4 inline-flex rounded-[8px] bg-black text-white text-[13px] font-medium px-4 py-2">Tạo bài viết</a>
        </div>
      ) : showEmptyFiltered ? (
        <div className="rounded-[20px] bg-white border border-dashed border-[var(--color-mist-gray)] p-8 text-center">
          <p className="text-[14px] font-medium">Không tìm thấy bài nào</p>
          <p className="mt-1 text-[13px] text-[var(--color-iron)]">
            Thử đổi bộ lọc <span className="font-medium">{FILTERS.find((f) => f.v === type)?.l}</span>
            {qDebounced ? <> hoặc từ khóa “{qDebounced.slice(0, 40)}”</> : null} — hoặc bấm <button onClick={() => { setType("all"); setQ(""); }} className="underline">Xóa bộ lọc</button>.
          </p>
        </div>
      ) : posts.length === 0 ? null : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {posts.map((p) => (
              <div key={p.id} className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] overflow-hidden flex flex-col">
                {p.full_picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.full_picture} alt="" className="h-40 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="h-24 bg-[var(--color-warm-canvas)] flex items-center justify-center text-[12px] text-[var(--color-iron)]">
                    {p.type ?? "post"}
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <p className="text-[13px] leading-[1.5] line-clamp-3 whitespace-pre-wrap break-words">{p.message ?? p.story ?? "— Không có nội dung văn bản —"}</p>
                  <p className="text-[11px] text-[var(--color-pebble)]">{new Date(p.created_time).toLocaleString("vi-VN")}</p>
                  <div className="mt-auto flex gap-2">
                    <button onClick={() => openDetail(p.id)} className="text-[12px] font-medium rounded-[8px] border border-[var(--color-mist-gray)] px-2.5 py-1 hover:bg-[var(--color-warm-canvas)]">
                      Chi tiết
                    </button>
                    <button
                      onClick={() => del(p.id)}
                      disabled={deleting === p.id}
                      className="text-[12px] font-medium rounded-[8px] bg-white border border-[#ffd9cc] text-[#772914] px-2.5 py-1 hover:bg-[#fff1ec] disabled:opacity-50"
                    >
                      {deleting === p.id ? "Đang xóa…" : "Xóa"}
                    </button>
                    {p.permalink_url && (
                      <a href={p.permalink_url} target="_blank" rel="noreferrer" className="text-[12px] text-[var(--color-deep-navy)] underline ml-auto">
                        Mở FB
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 justify-center">
            <button
              disabled={!cursors.before || loading}
              onClick={() => load({ before: cursors.before })}
              className="rounded-[8px] border border-[var(--color-mist-gray)] px-4 py-2 text-[13px] disabled:opacity-40"
            >
              ← Trước
            </button>
            <button
              disabled={!cursors.after || loading}
              onClick={() => load({ after: cursors.after })}
              className="rounded-[8px] bg-black text-white px-4 py-2 text-[13px] disabled:opacity-40"
            >
              Tiếp →
            </button>
          </div>
        </>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDetail(null)} role="dialog" aria-modal="true">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[640px] rounded-[20px] bg-white p-6 max-h-[85vh] overflow-auto">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-[14px] font-semibold">Chi tiết bài viết</h3>
              <button onClick={() => setDetail(null)} aria-label="Đóng" className="rounded-full border border-[var(--color-mist-gray)] h-8 w-8 flex items-center justify-center">✕</button>
            </div>
            {detail.full_picture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={detail.full_picture} alt="" className="mt-4 rounded-[12px] w-full object-cover max-h-[360px]" />
            )}
            <p className="mt-4 text-[14px] leading-[1.6] whitespace-pre-wrap break-words">{detail.message ?? detail.story ?? "(trống)"}</p>
            <p className="mt-2 text-[12px] text-[var(--color-pebble)]">{new Date(detail.created_time).toLocaleString("vi-VN")}</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => del(detail.id)} className="rounded-[8px] bg-[#772914] text-white px-4 py-2 text-[13px]">Xóa bài</button>
              {detail.permalink_url && <a href={detail.permalink_url} target="_blank" rel="noreferrer" className="rounded-[8px] border border-[var(--color-mist-gray)] px-4 py-2 text-[13px]">Mở trên Facebook</a>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

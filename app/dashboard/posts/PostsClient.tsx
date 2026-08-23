"use client";
import { useCallback, useEffect, useState } from "react";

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
  const [detail, setDetail] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 400);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async (opts: { after?: string; before?: string } = {}) => {
    setLoading(true);
    setErr(null);
    try {
      const url = new URL(`/api/pages/${pageId}/posts`, window.location.origin);
      url.searchParams.set("limit", "12");
      url.searchParams.set("type", type);
      if (qDebounced) url.searchParams.set("q", qDebounced);
      if (opts.after) url.searchParams.set("after", opts.after);
      if (opts.before) url.searchParams.set("before", opts.before);
      const r = await fetch(url.toString(), { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "load failed");
      setPosts(j.data ?? []);
      setCursors(j.paging?.cursors ?? {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi tải bài viết");
    } finally {
      setLoading(false);
    }
  }, [pageId, qDebounced, type]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    load();
  }, [load]);

  async function openDetail(id: string) {
    try {
      const r = await fetch(`/api/pages/${pageId}/posts/${encodeURIComponent(id)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "detail failed");
      setDetail(j);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi xem chi tiết");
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
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4 flex flex-col sm:flex-row gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tìm theo nội dung bài viết…"
          className="flex-1 rounded-[12px] border border-[var(--color-mist-gray)] bg-[var(--color-warm-canvas)] px-3 py-2 text-[14px] outline-none focus:border-[var(--color-deep-navy)]"
        />
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.v}
              onClick={() => setType(f.v)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium border ${type === f.v ? "bg-[var(--color-ink-black)] text-white border-[var(--color-ink-black)]" : "bg-white border-[var(--color-mist-gray)] text-[var(--color-iron)] hover:text-[var(--color-ink-black)]"}`}
            >
              {f.l}
            </button>
          ))}
        </div>
      </div>

      {err && <div className="rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-4 py-3 text-[13px] text-[#772914]">{err}</div>}

      {loading ? (
        <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-8 text-center text-[14px] text-[var(--color-iron)]">
          Đang tải…
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-dashed border-[var(--color-mist-gray)] p-8 text-center">
          <p className="text-[14px] font-medium">Không có bài nào</p>
          <p className="text-[13px] text-[var(--color-iron)]">Thử đổi filter hoặc từ khóa.</p>
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {posts.map((p) => (
              <div key={p.id} className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] overflow-hidden flex flex-col">
                {p.full_picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.full_picture} alt="" className="h-40 w-full object-cover" />
                ) : (
                  <div className="h-24 bg-[var(--color-warm-canvas)] flex items-center justify-center text-[12px] text-[var(--color-iron)]">
                    {p.type ?? "post"}
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <p className="text-[13px] leading-[1.5] line-clamp-3">{p.message ?? p.story ?? "— Không có nội dung văn bản —"}</p>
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
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[640px] rounded-[20px] bg-white p-6 max-h-[85vh] overflow-auto">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-[14px] font-semibold">Chi tiết bài viết</h3>
              <button onClick={() => setDetail(null)} className="rounded-full border border-[var(--color-mist-gray)] h-8 w-8 flex items-center justify-center">✕</button>
            </div>
            {detail.full_picture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={detail.full_picture} alt="" className="mt-4 rounded-[12px] w-full object-cover max-h-[360px]" />
            )}
            <p className="mt-4 text-[14px] leading-[1.6] whitespace-pre-wrap">{detail.message ?? detail.story ?? "(trống)"}</p>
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

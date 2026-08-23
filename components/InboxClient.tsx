"use client";
import { useEffect, useState } from "react";

type Ev = { id: string; eventId: string; fbPageId: string | null; type: string; payload: string; read: boolean; createdAt: string };

export default function InboxClient() {
  const [events, setEvents] = useState<Ev[]>([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState<"all"|"unread">("all");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setLoading(true); setErr(null);
    try {
      const qs = filter === "unread" ? "?unread=1" : "";
      const r = await fetch(`/api/inbox${qs}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Load inbox failed");
      setEvents(j.events ?? []);
      setUnread(j.unreadCount ?? 0);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [filter]);

  async function markRead(id: string) {
    try {
      // Use PATCH to mark single read — fallback: POST to inbox read endpoint; if not implemented, optimistic local
      const r = await fetch(`/api/inbox`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (r.ok) setEvents((prev) => prev.map((e) => e.id === id ? { ...e, read: true } : e));
      else setEvents((prev) => prev.map((e) => e.id === id ? { ...e, read: true } : e)); // optimistic even if endpoint missing
    } catch { setEvents((prev) => prev.map((e) => e.id === id ? { ...e, read: true } : e)); }
  }
  async function markAllRead() {
    try { await fetch(`/api/inbox`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) }); } catch {}
    setEvents((prev) => prev.map((e) => ({ ...e, read: true })));
    setUnread(0);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setFilter("all")} className={`rounded-full px-3 py-1 text-[13px] border ${filter==="all"?"bg-black text-white border-black":"bg-white border-[var(--color-mist-gray)]"}`}>Tất cả</button>
        <button onClick={() => setFilter("unread")} className={`rounded-full px-3 py-1 text-[13px] border ${filter==="unread"?"bg-black text-white border-black":"bg-white border-[var(--color-mist-gray)]"}`}>Chưa đọc {unread>0?`(${unread})`:""}</button>
        <button onClick={load} className="rounded-full px-3 py-1 text-[13px] border bg-white border-[var(--color-mist-gray)]">Làm mới</button>
        {unread>0 && <button onClick={markAllRead} className="rounded-full px-3 py-1 text-[13px] border bg-white border-[var(--color-mist-gray)]">Đánh dấu đã đọc hết</button>}
      </div>
      {loading ? <p className="text-[13px] text-[var(--color-iron)]">Đang tải…</p> : null}
      {err && <div role="alert" className="rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-3 py-2 text-[13px] text-[#772914]">{err}</div>}
      {!loading && events.length===0 ? <p className="text-[13px] text-[var(--color-iron)]">Không có thông báo nào{filter==="unread"?" chưa đọc":""}.</p> : null}
      <div className="space-y-2">
        {events.map((ev) => (
          <div key={ev.id} className={`rounded-[16px] border p-4 flex gap-3 ${ev.read?"bg-white border-[var(--color-mist-gray)]":"bg-[#fffbeb] border-amber-200"}`}>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ev.read?"bg-gray-100":"bg-amber-100"}`}>{ev.type}</span>
                {ev.fbPageId && <span className="text-[11px] text-[var(--color-pebble)]">{ev.fbPageId}</span>}
                <span className="text-[11px] text-[var(--color-pebble)]">{new Date(ev.createdAt).toLocaleString("vi-VN")}</span>
                {!ev.read && <span className="rounded-full bg-red-500 text-white text-[10px] px-1.5 py-0.5">MỚI</span>}
              </div>
              <pre className="mt-2 text-[12px] bg-[var(--color-warm-canvas)] rounded-[8px] p-2 overflow-auto max-h-[160px] whitespace-pre-wrap break-words">{(() => { try { return JSON.stringify(JSON.parse(ev.payload), null, 2); } catch { return ev.payload.slice(0,800); }})()}</pre>
            </div>
            {!ev.read && <button onClick={() => markRead(ev.id)} className="h-fit rounded-[8px] border border-[var(--color-mist-gray)] bg-white px-2 py-1 text-[12px]">Đã đọc</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type PageItem = { id: string; fbPageId: string; name: string; category: string | null; pictureUrl: string | null };

export default function PagesClient() {
  const router = useRouter();
  const [pages, setPages] = useState<PageItem[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch("/api/pages", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "load failed");
      setPages(j.pages ?? []);
      setActive(j.activePageId ?? null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi tải Pages");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function setActivePage(fbPageId: string) {
    setSaving(fbPageId);
    try {
      const r = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fbPageId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "set active failed");
      setActive(j.activePageId);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Lỗi chọn Page");
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6">
        <p className="text-[14px] text-[var(--color-iron)]">Đang tải Pages từ Facebook…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-semibold text-[var(--color-ink-black)]">Pages của bạn</h2>
        <button
          onClick={load}
          className="text-[13px] font-medium rounded-[8px] border border-[var(--color-mist-gray)] px-3 py-1.5 hover:bg-[var(--color-warm-canvas)]"
        >
          Đồng bộ lại
        </button>
      </div>
      {err && (
        <div className="rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-4 py-3 text-[13px] text-[#772914]">{err}</div>
      )}
      {pages.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-dashed border-[var(--color-mist-gray)] p-8 text-center">
          <p className="text-[14px] font-medium text-[var(--color-ink-black)]">Chưa có Page nào</p>
          <p className="mt-1 text-[13px] text-[var(--color-iron)]">
            Tài khoản này chưa quản lý Page nào, hoặc cần cấp quyền <code className="text-[11px]">pages_show_list</code>.
          </p>
          <a href="/api/auth/facebook" className="mt-4 inline-flex rounded-[8px] bg-black text-white text-[13px] font-medium px-4 py-2">
            Kết nối lại Facebook
          </a>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {pages.map((p) => {
            const isActive = active === p.fbPageId;
            return (
              <div
                key={p.fbPageId}
                className={`rounded-[20px] border p-4 flex gap-3 items-center ${isActive ? "bg-[var(--color-deep-navy)] text-white border-[var(--color-deep-navy)]" : "bg-white border-[var(--color-mist-gray)]"}`}
              >
                {p.pictureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.pictureUrl} alt="" className="h-10 w-10 rounded-full object-cover border border-white/20" />
                ) : (
                  <span className="h-10 w-10 rounded-full bg-[var(--color-warm-canvas)] border border-[var(--color-mist-gray)] flex items-center justify-center text-[12px] font-bold text-[var(--color-iron)]">
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-[14px] font-semibold truncate ${isActive ? "text-white" : "text-[var(--color-ink-black)]"}`}>{p.name}</p>
                  <p className={`text-[12px] truncate ${isActive ? "text-white/70" : "text-[var(--color-iron)]"}`}>{p.category ?? p.fbPageId}</p>
                </div>
                {isActive ? (
                  <span className="shrink-0 rounded-full bg-white text-[var(--color-deep-navy)] text-[11px] font-semibold px-2.5 py-1">Active</span>
                ) : (
                  <button
                    onClick={() => setActivePage(p.fbPageId)}
                    disabled={!!saving}
                    className="shrink-0 rounded-[8px] bg-black text-white text-[12px] font-medium px-3 py-1.5 hover:bg-[var(--color-deep-navy)] disabled:opacity-50"
                  >
                    {saving === p.fbPageId ? "…" : "Chọn"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {active && (
        <p className="text-[12px] text-[var(--color-iron)]">
          Active Page: <span className="font-mono text-[var(--color-ink-black)]">{active}</span> — dùng cho Posts/Composer/Insights ở T2→T4.
        </p>
      )}
    </div>
  );
}

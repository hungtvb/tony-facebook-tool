"use client";
import { useEffect, useState } from "react";

export default function InboxBadge() {
  const [unread, setUnread] = useState<number>(0);
  useEffect(() => {
    let id: ReturnType<typeof setInterval>;
    async function tick() {
      try {
        const r = await fetch("/api/inbox?unread=1", { cache: "no-store" });
        const j = await r.json();
        if (r.ok) setUnread(j.unreadCount ?? 0);
      } catch {}
    }
    tick();
    id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  if (unread === 0) return null;
  return <span className="ml-1 rounded-full bg-red-500 text-white text-[11px] px-1.5 py-0.5 min-w-[18px] inline-flex items-center justify-center">{unread > 99 ? "99+" : unread}</span>;
}

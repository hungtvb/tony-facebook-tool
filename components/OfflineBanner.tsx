"use client";
import { useEffect, useState } from "react";
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const on = () => setOffline(!navigator.onLine);
    on();
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  if (!offline) return null;
  return <div role="status" aria-live="polite" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-full bg-black text-white text-[12px] font-medium px-4 py-2 shadow-lg">Mất kết nối — kiểm tra mạng và thử lại</div>;
}

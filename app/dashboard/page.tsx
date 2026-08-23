import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Link from "next/link";
import PagesClient from "./PagesClient";
import InboxBadge from "@/components/InboxBadge";

export default async function DashboardPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/dashboard");
  return (
    <div className="min-h-screen bg-[var(--color-warm-canvas)]">
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-[var(--color-mist-gray)]">
        <div className="mx-auto max-w-[1200px] px-6 h-[64px] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-full bg-black flex items-center justify-center">
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <span className="text-[14px] font-semibold">Tony Facebook Tool</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-[13px] text-[var(--color-iron)]">{s.name}</span>
            <span className="inline-flex rounded-full bg-[var(--color-deep-navy)] text-white px-3 py-1 text-[12px] font-medium">
              {s.plan}
            </span>
            <form action="/api/auth/logout" method="get">
              <button className="text-[13px] font-medium px-3 py-1.5 rounded-[8px] border border-[var(--color-mist-gray)] hover:bg-[var(--color-warm-canvas)]">
                Đăng xuất
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1200px] px-6 py-8 grid md:grid-cols-[220px_1fr] gap-6">
        <aside className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-4 h-fit sticky top-[80px] shadow-[rgba(239,239,239,0.55)_0px_2px_15px_0px]">
          <nav className="flex flex-col gap-1 text-[14px]">
            <Link href="/dashboard" className="rounded-[8px] bg-[var(--color-ink-black)] text-white px-3 py-2 font-medium">
              Tổng quan
            </Link>
            <Link href="/dashboard/posts" className="rounded-[8px] px-3 py-2 text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)] font-medium flex items-center justify-between">
              <span>Bài viết</span><InboxBadge />
            </Link>
            <Link href="/dashboard/composer" className="rounded-[8px] px-3 py-2 text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)] font-medium">
              Đăng bài
            </Link>
            <Link href="/dashboard/insights" className="rounded-[8px] px-3 py-2 text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)] font-medium">
              Thống kê
            </Link>
            <Link href="/dashboard/bulk" className="rounded-[8px] px-3 py-2 text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)] font-medium">
              Bulk & Hàng đợi
            </Link>
            <Link href="/dashboard/inbox" className="rounded-[8px] px-3 py-2 text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)] font-medium flex items-center justify-between">
              <span>Hộp thư</span><InboxBadge />
            </Link>
            <Link href="/billing" className="rounded-[8px] px-3 py-2 text-[var(--color-iron)] hover:text-[var(--color-ink-black)] hover:bg-[var(--color-warm-canvas)]">
              Gói & thanh toán
            </Link>
          </nav>
          <p className="mt-4 text-[11px] text-[var(--color-pebble)]">Chọn Page để làm việc với Bài viết, Đăng bài và Thống kê.</p>
        </aside>
        <main className="space-y-6">
          <div className="rounded-[20px] bg-white border border-[var(--color-mist-gray)] p-6 shadow-[rgba(239,239,239,0.55)_0px_2px_15px_0px]">
            <h1 className="font-display text-[27px] font-bold tracking-[-0.026em]">Chào {s.name} 👋</h1>
            <p className="mt-2 text-[14px] text-[var(--color-iron)]">
              Chọn một Page bên dưới để sử dụng cho các mục Bài viết, Đăng bài và Thống kê.
            </p>
            <div className="mt-4 flex gap-3">
              <Link
                href="/api/auth/facebook"
                className="inline-flex rounded-[8px] bg-black text-white text-[13px] font-medium px-4 py-2 hover:bg-[var(--color-deep-navy)]"
              >
                Kết nối lại Facebook
              </Link>
              <span className="inline-flex items-center rounded-full bg-[var(--color-warm-canvas)] border border-[var(--color-mist-gray)] px-3 py-1 text-[12px] text-[var(--color-iron)]">
                {s.name} · {s.plan}
              </span>
            </div>
          </div>
          <PagesClient />
        </main>
      </div>
    </div>
  );
}

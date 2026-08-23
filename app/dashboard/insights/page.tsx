import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import InsightsClient from "./InsightsClient";

export default async function InsightsPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/dashboard/insights");
  const user = await db.user.findUnique({ where: { id: s.userId } });
  const active = user?.activePageId;
  if (!active) redirect("/dashboard");
  return (
    <div className="min-h-screen bg-[var(--color-warm-canvas)]">
      <div className="mx-auto max-w-[1200px] px-6 py-6">
        <div className="flex items-center gap-2 text-[13px] text-[var(--color-iron)]"><a href="/dashboard" className="hover:text-[var(--color-ink-black)]">← Dashboard</a><span>·</span><span className="font-mono text-[var(--color-ink-black)]">{active}</span><span className="ml-2 rounded-full bg-[var(--color-deep-navy)] text-white px-2 py-0.5 text-[11px]">PRO</span></div>
        <h1 className="font-display mt-2 text-[27px] font-bold tracking-[-0.026em]">Thống kê</h1>
        <p className="text-[14px] text-[var(--color-iron)]">Theo dõi lượt hiển thị và tương tác 7 & 28 ngày — dành cho gói PRO.</p>
        <div className="mt-6"><InsightsClient pageId={active} /></div>
      </div>
    </div>
  );
}

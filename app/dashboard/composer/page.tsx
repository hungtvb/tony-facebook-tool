import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import ComposerClient from "./ComposerClient";

export default async function ComposerPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/dashboard/composer");
  const user = await db.user.findUnique({ where: { id: s.userId } });
  const active = user?.activePageId;
  if (!active) redirect("/dashboard");
  return (
    <div className="min-h-screen bg-[var(--color-warm-canvas)]">
      <div className="mx-auto max-w-[1200px] px-6 py-6">
        <div className="flex items-center gap-2 text-[13px] text-[var(--color-iron)]">
          <a href="/dashboard" className="hover:text-[var(--color-ink-black)]">← Dashboard</a>
          <span>·</span>
          <span className="font-mono text-[var(--color-ink-black)]">{active}</span>
        </div>
        <h1 className="font-display mt-2 text-[27px] font-bold tracking-[-0.026em]">Đăng bài</h1>
        <p className="text-[14px] text-[var(--color-iron)]">Soạn nội dung, thêm ảnh hoặc link. Gói miễn phí 1 ảnh/bài — PRO nhiều ảnh và hẹn giờ.</p>
        <div className="mt-6">
          <ComposerClient pageId={active} />
        </div>
      </div>
    </div>
  );
}

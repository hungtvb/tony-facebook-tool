import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import PostsClient from "./PostsClient";

export default async function PostsPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/dashboard/posts");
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
        <h1 className="font-display mt-2 text-[27px] font-bold tracking-[-0.026em]">Bài viết</h1>
        <p className="text-[14px] text-[var(--color-iron)]">Tìm kiếm, lọc theo loại, xem chi tiết và xóa bài — ngay trong ứng dụng.</p>
        <div className="mt-6">
          <PostsClient pageId={active} />
        </div>
      </div>
    </div>
  );
}

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import InboxClient from "@/components/InboxClient";

export default async function InboxPage() {
  const s = await getSession();
  if (!s) redirect("/login?next=/dashboard/inbox");
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8">
      <h1 className="font-[var(--font-eudoxus)] text-[22px] font-extrabold tracking-[-0.02em]">Hộp thư — Thông báo Facebook</h1>
      <p className="text-[13px] text-[var(--color-iron)] mt-1">Webhook realtime: bình luận, tin nhắn, feed. Webhook lưu vào WebhookEvent — bấm &quot;Đã đọc&quot; để đánh dấu.</p>
      <div className="mt-6"><InboxClient /></div>
    </div>
  );
}

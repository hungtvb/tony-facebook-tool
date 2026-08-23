import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import BulkClient from "./BulkClient";

export default async function BulkPage() {
  const store = await cookies();
  const token = store.get("__tony_session")?.value;
  if (!token) redirect("/login?next=/dashboard/bulk");
  // decode activePageId from session without verify overhead — client fetches queue with pageId; default from cookie
  let pageId = store.get("active_page_id")?.value ?? "demo_page_1";
  // Also offer picker if needed — for now use activePageId
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8">
      <h1 className="font-[var(--font-eudoxus)] text-[22px] font-extrabold tracking-[-0.02em]">Bulk & Hàng đợi</h1>
      <p className="text-[13px] text-[var(--color-iron)] mt-1">Import hàng loạt và xem hàng đợi hẹn giờ. Cron <code className="bg-white px-1 border rounded">/api/cron/publish</code> chạy mỗi phút.</p>
      <div className="mt-6"><BulkClient pageId={pageId} /></div>
    </div>
  );
}

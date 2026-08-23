import BillingClient from "./BillingClient";

export default function BillingPage() {
  return (
    <div className="min-h-screen bg-[var(--color-warm-canvas)]">
      <div className="mx-auto max-w-[1200px] px-6 py-8">
        <a href="/dashboard" className="text-[13px] text-[var(--color-iron)] hover:text-[var(--color-ink-black)]">← Dashboard</a>
        <h1 className="font-display mt-2 text-[32px] font-extrabold tracking-[-0.035em]">Gói & thanh toán</h1>
        <p className="text-[14px] text-[var(--color-iron)]">Miễn phí 30 bài/tháng. PRO 199.000đ/tháng — nâng cấp khi cần, hủy bất kỳ lúc nào.</p>
        <div className="mt-6"><BillingClient /></div>
      </div>
    </div>
  );
}

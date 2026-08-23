import BillingClient from "./BillingClient";

export default function BillingPage() {
  return (
    <div className="min-h-screen bg-[var(--color-warm-canvas)]">
      <div className="mx-auto max-w-[1200px] px-6 py-8">
        <a href="/dashboard" className="text-[13px] text-[var(--color-iron)] hover:text-[var(--color-ink-black)]">← Dashboard</a>
        <h1 className="font-display mt-2 text-[32px] font-extrabold tracking-[-0.035em]">Billing</h1>
        <p className="text-[14px] text-[var(--color-iron)]">PayOS 199k/th → PRO. FREE 30 bài/tháng paywall cứng (402).</p>
        <div className="mt-6"><BillingClient /></div>
      </div>
    </div>
  );
}

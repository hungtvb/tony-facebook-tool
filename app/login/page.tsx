import Link from "next/link";

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string; next?: string };
}) {
  const error = searchParams?.error;
  const next = searchParams?.next ?? "/dashboard";
  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-warm-canvas)]">
      <header className="mx-auto max-w-[1200px] w-full px-6 h-[64px] flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-full bg-black flex items-center justify-center">
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </span>
          <span className="text-[14px] font-semibold tracking-tight text-[var(--color-ink-black)]">
            Tony Facebook Tool
          </span>
        </Link>
        <Link href="/" className="text-[13px] font-medium text-[var(--color-iron)] hover:text-[var(--color-ink-black)]">
          ← Về trang chủ
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[440px] rounded-[20px] bg-white p-8 shadow-[rgba(23,24,26,0.1)_0px_0px_0px_1px,rgba(23,24,26,0.03)_0px_8px_16px_0px] border border-[var(--color-mist-gray)]">
          <div className="inline-flex rounded-full bg-[var(--color-warm-canvas)] border border-[var(--color-mist-gray)] px-3 py-1 text-[12px] font-medium text-[var(--color-iron)]">
            Kết nối Facebook Page
          </div>
          <h1 className="font-display mt-4 text-[27px] font-bold tracking-[-0.026em] text-[var(--color-ink-black)]">
            Đăng nhập với Facebook
          </h1>
          <p className="mt-2 text-[14px] leading-[1.6] text-[var(--color-iron)]">
            Cho phép quản lý Page: xem bài, đăng bài, hẹn giờ, insights. Token được mã hóa AES-GCM.
          </p>
          {error && (
            <div className="mt-4 rounded-[12px] bg-[#fff1ec] border border-[#ffd9cc] px-4 py-3 text-[13px] text-[#772914]">
              Lỗi: {decodeURIComponent(error)} — thử lại hoặc kiểm tra cấu hình FACEBOOK_APP_ID.
            </div>
          )}
          <a
            href={`/api/auth/facebook?next=${encodeURIComponent(next)}`}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#0866ff] text-white text-[14px] font-medium px-[22px] py-[11px] hover:bg-[#0655d9] transition-colors"
          >
            <span className="h-5 w-5 rounded-full bg-white text-[#0866ff] flex items-center justify-center text-[12px] font-bold">f</span>
            Tiếp tục với Facebook
          </a>
          <p className="mt-4 text-center text-[12px] text-[var(--color-pebble)]">
            Bằng việc tiếp tục, bạn đồng ý cho phép đọc Page & đăng bài thay mặt Page.
          </p>
          <div className="mt-6 rounded-[12px] bg-[var(--color-warm-canvas)] border border-[var(--color-mist-gray)] p-4">
            <p className="text-[12px] font-semibold text-[var(--color-ink-black)]">Cần cấu hình</p>
            <p className="mt-1 text-[12px] leading-[1.5] text-[var(--color-iron)]">
              Tạo app tại developers.facebook.com → thêm Facebook Login → redirect URI:{" "}
              <code className="rounded bg-white border border-[var(--color-mist-gray)] px-1 py-0.5 text-[11px]">
                /api/auth/callback
              </code>
              . Đồng bộ <code className="text-[11px]">FACEBOOK_APP_ID</code> vào Vercel env.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

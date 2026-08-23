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
            Kết nối Facebook
          </div>
          <h1 className="font-display mt-4 text-[27px] font-bold tracking-[-0.026em] text-[var(--color-ink-black)]">
            Kết nối Facebook để bắt đầu
          </h1>
          <p className="mt-2 text-[14px] leading-[1.6] text-[var(--color-iron)]">
            Cấp quyền quản lý Page để xem, đăng bài, hẹn giờ và xem thống kê.
          </p>
          {error && (
            <div className="mt-4 rounded-[12px] border px-4 py-3 text-[13px]" style={{ background: error === "access_denied" ? "#eef2ff" : error === "state_mismatch" ? "#fff7ed" : "#fff1ec", borderColor: error === "access_denied" ? "#c7d2fe" : error === "state_mismatch" ? "#fed7aa" : "#ffd9cc", color: error === "access_denied" ? "#3730a3" : error === "state_mismatch" ? "#7c2d12" : "#772914" }}>
              {error === "access_denied" && <>Bạn đã từ chối cấp quyền. Vui lòng thử lại và chọn <b>Cho phép</b> để tiếp tục.</>}
              {error === "state_mismatch" && <>Phiên đăng nhập đã hết hạn (10 phút). Vui lòng bấm <b>Tiếp tục với Facebook</b> lại.</>}
              {error === "session_expired" && <>Phiên đã hết hạn. Vui lòng đăng nhập lại.</>}
              {error === "state_expired" && <>Phiên đã hết hạn. Vui lòng đăng nhập lại.</>}
              {!["access_denied", "state_mismatch", "session_expired", "state_expired"].includes(error) && <>Không kết nối được: {decodeURIComponent(error)} — vui lòng thử lại.</>}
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
            Khi tiếp tục, bạn cho phép ứng dụng quản lý Page thay mặt bạn.
          </p>
        </div>
      </main>
    </div>
  );
}

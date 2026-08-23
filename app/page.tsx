import Link from "next/link";

function LogoMark() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="h-7 w-7 rounded-full bg-[var(--color-pure-black)] flex items-center justify-center">
        <span className="h-2.5 w-2.5 rounded-full bg-white" />
      </span>
      <span className="text-[14px] font-semibold tracking-tight text-[var(--color-ink-black)]">
        Tony Facebook Tool
      </span>
    </Link>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 bg-[var(--color-warm-canvas)]/80 backdrop-blur-md border-b border-[var(--color-mist-gray)]">
      <div className="mx-auto max-w-[1200px] px-6 h-[64px] flex items-center justify-between">
        <div className="flex items-center gap-8">
          <LogoMark />
          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--color-ink-black)]">
            <a href="#features" className="hover:text-[var(--color-deep-navy)] transition-colors">
              Tính năng
            </a>
            <a href="#pricing" className="hover:text-[var(--color-deep-navy)] transition-colors">
              Bảng giá
            </a>
            <a href="#how-it-works" className="hover:text-[var(--color-deep-navy)] transition-colors">
              Cách hoạt động
            </a>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-[14px] font-medium text-[var(--color-ink-black)] px-4 py-2 hover:text-[var(--color-deep-navy)] transition-colors"
          >
            Đăng nhập
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-[8px] bg-[var(--color-pure-black)] text-white text-[14px] font-medium px-[22px] py-[10px] shadow-[0_1px_2px_rgba(0,0,0,0.08),0_0.5px_0_rgba(0,0,0,0.12)] hover:bg-[var(--color-deep-navy)] transition-colors"
          >
            Kết nối Facebook
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-[1200px] px-6 pt-20 pb-16 text-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-mist-gray)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--color-iron)]">
        <span className="h-2 w-2 rounded-full bg-[var(--color-deep-navy)]" />
        Dành cho quản trị Page Facebook
      </div>
      <h1 className="font-display mx-auto mt-8 max-w-[720px] text-[48px] md:text-[58px] font-extrabold leading-[1.0] tracking-[-0.035em] text-[var(--color-ink-black)]">
        Quản lý Facebook Page
        <br />
        <span className="text-[var(--color-deep-navy)]">gọn, nhanh, đúng việc.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-[560px] text-[16px] md:text-[18px] leading-[1.62] text-[var(--color-iron)]">
        Kết nối Page, duyệt và đăng bài, hẹn giờ, xem hiệu quả — tất cả ở một nơi. Bắt đầu miễn phí, nâng cấp khi cần.
      </p>
      <div className="mt-8 flex items-center justify-center gap-4">
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-[8px] bg-[var(--color-pure-black)] text-white text-[14px] font-medium px-[22px] py-[10px] shadow-[0_1px_2px_rgba(0,0,0,0.08),0_0.5px_0_rgba(0,0,0,0.12)] hover:bg-[var(--color-deep-navy)] transition-colors"
        >
          Bắt đầu miễn phí
        </Link>
        <a
          href="#features"
          className="inline-flex items-center justify-center rounded-[8px] border border-[var(--color-ink-black)] bg-transparent text-[var(--color-ink-black)] text-[14px] font-medium px-[22px] py-[10px] hover:bg-[var(--color-ink-black)] hover:text-white transition-colors"
        >
          Xem tính năng
        </a>
      </div>
      {/* Social proof placeholder */}
      <p className="mt-10 text-[12px] font-medium tracking-wide uppercase text-[var(--color-pebble)]">
        Miễn phí 30 bài/tháng · PRO 199.000đ/tháng
      </p>
    </section>
  );
}

function FeatureGrid() {
  const features = [
    {
      title: "Kết nối Page",
      desc: "Đăng nhập Facebook, chọn Page bạn quản lý và bắt đầu ngay.",
      wash: "bg-[var(--color-violet-wash)]",
      accent: "text-[var(--color-deep-violet)]",
      badge: "bg-[var(--color-violet-veil)] text-[var(--color-deep-violet)]",
      badgeLabel: "Kết nối",
    },
    {
      title: "Quản lý bài viết",
      desc: "Tìm kiếm, lọc theo loại, xem chi tiết và xóa bài ngay trong app.",
      wash: "bg-[var(--color-teal-mist)]",
      accent: "text-[var(--color-deep-teal)]",
      badge: "bg-[var(--color-sky-tint)] text-[var(--color-deep-teal)]",
      badgeLabel: "Bài viết",
    },
    {
      title: "Đăng & hẹn giờ",
      desc: "Đăng ngay hoặc hẹn lịch. Gói miễn phí 1 ảnh/bài, PRO nhiều ảnh và hẹn giờ linh hoạt.",
      wash: "bg-[var(--color-amber-cream)]",
      accent: "text-[var(--color-deep-amber)]",
      badge: "bg-[var(--color-honey-veil)] text-[var(--color-burnt-sienna)]",
      badgeLabel: "Đăng bài",
    },
  ];
  return (
    <section id="features" className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="grid md:grid-cols-3 gap-6">
        {features.map((f) => (
          <div
            key={f.title}
            className="rounded-[20px] bg-white p-6 shadow-[rgba(239,239,239,0.55)_0px_2px_15px_0px] border border-[var(--color-mist-gray)] flex flex-col gap-4"
          >
            <div className={`inline-flex self-start rounded-full px-2.5 py-1 text-[12px] font-medium ${f.badge}`}>
              {f.badgeLabel}
            </div>
            <h3 className={`font-display text-[21px] font-bold leading-[1.2] tracking-[-0.026em] ${f.accent}`}>
              {f.title}
            </h3>
            <p className="text-[14px] leading-[1.62] text-[var(--color-ink-black)]">{f.desc}</p>
            <div className={`mt-auto rounded-[12px] h-[120px] flex items-center justify-center text-[12px] font-medium ${f.wash} ${f.accent} border border-[var(--color-mist-gray)]`}>
              Preview · {f.title}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="rounded-[20px] bg-white p-8 md:p-10 shadow-[rgba(23,24,26,0.1)_0px_0px_0px_1px,rgba(23,24,26,0.03)_0px_8px_16px_0px] border border-[var(--color-mist-gray)]">
        <div className="grid md:grid-cols-2 gap-8">
          <div className="rounded-[20px] border border-[var(--color-mist-gray)] p-6 bg-[var(--color-warm-canvas)]">
            <div className="inline-flex rounded-full bg-white border border-[var(--color-mist-gray)] px-3 py-1 text-[12px] font-medium text-[var(--color-iron)]">
              Miễn phí
            </div>
            <p className="mt-4 font-display text-[32px] font-extrabold tracking-[-0.026em] text-[var(--color-ink-black)]">
              0đ
            </p>
            <p className="text-[13px] text-[var(--color-iron)]">30 bài/tháng · 1–2 Page · văn bản + 1 ảnh</p>
            <ul className="mt-4 space-y-2 text-[14px] text-[var(--color-ink-black)]">
              <li>✓ Xem và lọc bài viết</li>
              <li>✓ Đăng bài kèm 1 ảnh</li>
              <li>✓ Xem chi tiết & xóa bài</li>
              <li className="text-[var(--color-iron)]">— Hẹn giờ, nhiều ảnh & thống kê dành cho PRO</li>
            </ul>
          </div>
          <div className="rounded-[20px] border border-[var(--color-deep-navy)] p-6 bg-[var(--color-deep-navy)] text-white">
            <div className="inline-flex rounded-full bg-white px-3 py-1 text-[12px] font-medium text-[var(--color-deep-navy)]">
              PRO
            </div>
            <p className="mt-4 font-display text-[32px] font-extrabold tracking-[-0.026em]">199.000đ/tháng</p>
            <p className="text-[13px] text-white/70">Không giới hạn Page & bài đăng</p>
            <ul className="mt-4 space-y-2 text-[14px]">
              <li>✓ Đăng nhiều ảnh (tối đa 10) & kèm link</li>
              <li>✓ Hẹn giờ đăng bài</li>
              <li>✓ Thống kê hiệu quả 7 & 28 ngày</li>
              <li>✓ Ưu tiên hỗ trợ</li>
            </ul>
            <Link
              href="/login"
              className="mt-6 inline-flex w-full justify-center rounded-[8px] bg-white text-[var(--color-deep-navy)] text-[14px] font-medium px-[22px] py-[10px] hover:bg-[var(--color-warm-canvas)] transition-colors"
            >
              Nâng cấp PRO
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="flex flex-col flex-1">
      <Nav />
      <main className="flex-1">
        <Hero />
        <FeatureGrid />
        <Pricing />
        <section id="how-it-works" className="mx-auto max-w-[1200px] px-6 py-10 text-center">
          <h2 className="font-display text-[27px] font-bold tracking-[-0.026em] text-[var(--color-ink-black)]">
            Cách hoạt động
          </h2>
          <p className="mx-auto mt-3 max-w-[560px] text-[14px] leading-[1.62] text-[var(--color-iron)]">
            1. Kết nối Facebook → 2. Chọn Page → 3. Quản lý & đăng bài. Nhanh, an toàn, tập trung vào công việc.
          </p>
        </section>
      </main>
      <footer className="mx-auto max-w-[1200px] px-6 py-8 text-[12px] text-[var(--color-pebble)]">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-t border-[var(--color-mist-gray)] pt-6">
          <span>© {new Date().getFullYear()} Tony Facebook Tool</span>
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--color-deep-navy)]" /> Vận hành ổn định · Bảo mật
          </span>
        </div>
      </footer>
    </div>
  );
}

import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import OfflineBanner from "@/components/OfflineBanner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600"],
  display: "swap",
});

// Eudoxus Sans substitute — Plus Jakarta Sans ExtraBold (800) matches Cycle spec: tight tracking, sculptural headings
const eudoxus = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-eudoxus",
  weight: ["700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tony Facebook Tool — Quản lý Facebook Page",
  description:
    "Kết nối và quản lý Facebook Page: xem bài viết, đăng bài, hẹn giờ, insights. Paywall cứng FREE 30 bài/tháng.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${eudoxus.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--color-warm-canvas)] text-[var(--color-ink-black)]">
        {children}
        <OfflineBanner />
    </body>
    </html>
  );
}

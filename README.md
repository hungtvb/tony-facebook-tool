# Tony Facebook Tool

> **Product** — Web app quản lý Facebook Page (không phải MVP cắt gọt)
> **Design:** Cycle (DESIGN 6) — Warm Canvas `#f7f7f7` · Ink Black `#171618` · Deep Navy `#0f1c41`
> **Board:** `tony-facebook-tool` (12 tickets) · **Repo:** https://github.com/hungtvb/tony-facebook-tool

## Stack

- Next.js 15 App Router + TypeScript
- Tailwind CSS v4 (`@import "tailwindcss"`, `@theme inline`)
- Fonts: Inter 400/500/600 (body/nav) + Plus Jakarta Sans 700/800 (thay Eudoxus Sans cho heading ≥32px)
- Prisma + SQLite dev / Postgres prod
- Graph API v20 wrapper `lib/fb.ts`

## Tính năng chính

1. **Kết nối Page** — OAuth FB → long-lived token (60d) → `me/accounts`
2. **Quản lý bài viết** — list/search/filter/pagination, detail, delete
3. **Đăng bài** — text + 1 ảnh FREE (30/tháng paywall cứng), multi/video PRO
4. **Hẹn giờ** — `scheduled_publish_time` 10m–75d (PRO)
5. **Insights** — reach/engagement + chart 7d/28d (PRO)
6. **Billing** — PayOS 199k/th, webhook → `plan=PRO`, quota reset hàng tháng

## FREE vs PRO

- **FREE:** 1-2 Page, 30 bài/tháng, text+1 ảnh — vượt → `402 { upgradeUrl }`
- **PRO 199k/th (PayOS):** unlimited, multi/video, hẹn giờ, insights

## Dev

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npx tsc --noEmit
npm run lint
```

## Env

```env
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
DATABASE_URL="file:./dev.db"
APP_SECRET= # AES-GCM key for token encryption
PAYOS_CLIENT_ID=
PAYOS_API_KEY=
PAYOS_CHECKSUM_KEY=
```

## Tickets

T0.1 Scaffold (ready) → T0.2 → T1.1 → T1.2 → T2.1/T3.1 → T3.2 → T4.1/T4.2 → T4.4 → T4.3

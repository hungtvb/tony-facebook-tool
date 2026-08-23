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
npx prisma generate
npx prisma db push
```

## Env

```env
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
DATABASE_URL="file:./dev.db"
APP_SECRET= # 32+ chars, dùng cho AES-GCM + jose JWT
PAYOS_CLIENT_ID=
PAYOS_API_KEY=
PAYOS_CHECKSUM_KEY=
PAYOS_API_URL=https://api-merchant.payos.vn
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Tạo FB app: https://developers.facebook.com → Facebook Login → Valid OAuth Redirect URI = `https://YOUR_DOMAIN/api/auth/callback` (và `http://localhost:3000/api/auth/callback` cho dev).

## Routes

- `/` landing Cycle, `/login`, `/dashboard` (Pages), `/dashboard/posts`, `/dashboard/composer`, `/dashboard/insights` (PRO), `/billing`
- `GET /api/auth/facebook`, `GET /api/auth/callback`, `POST /api/auth/logout`, `GET /api/me`, `GET /api/health`
- `GET /api/pages` + `POST /api/pages` (active), `GET /api/pages/[pageId]/posts?q&type&after&before`, `GET|DELETE /api/pages/[pageId]/posts/[postId]`
- `GET|POST /api/pages/[pageId]/composer` (FREE 1 ảnh, PRO multi+schedule), `GET /api/pages/[pageId]/insights?period=7d|28d` (PRO)
- `GET|POST /api/billing/create`, `POST /api/webhooks/payos`

## Deploy (Vercel)

1. Import repo vào Vercel, set env vars như trên (DATABASE_URL = Postgres `postgresql://...`, ví dụ Neon/Supabase).
2. `npx prisma db push` hoặc `migrate deploy` trên prod DB lần đầu.
3. PayOS webhook URL: `https://YOUR_DOMAIN/api/webhooks/payos`.

## Tickets

T0.1 Scaffold → T0.2 Foundation → T1.1 OAuth → T1.2 Pages → T2.1 Posts → T3.1 Composer FREE → T3.2 Composer PRO → T4.1 Insights → T4.2 Billing → T4.3 Polish — **DONE**

# Plan: Tony Facebook Tool — Full Product T0.2→T4.3

> Board: `tony-facebook-tool` · Repo: https://github.com/hungtvb/tony-facebook-tool
> Design: Cycle Warm Canvas #f7f7f7 · Ink #171618 · Navy #0f1c41
> Stack: Next.js 15 App Router + Tailwind v4 + Prisma (SQLite dev / Postgres prod) + Graph API v20 + PayOS
> Started: 2026-08-23

## Context
- T0.1 scaffold done (landing Cycle, globals.css @theme inline, fonts Inter + Plus Jakarta Sans).
- Repo mới 2 commits, chưa có DB/auth/FB logic. Issues rỗng (chưa tạo tickets GitHub).
- Goal: Full product không cắt MVP, đi tuần tự T0.2→T4.3, mỗi ticket xong phải `build + tsc + lint` xanh.

## Sequence & Dependencies
```
T0.2 Nền tảng (DB + libs core) — BLOCKER cho mọi thứ
 ├─ T1.1 OAuth FB (long-lived token)
 └─ T1.2 Quản lý Page (me/accounts)
     ├─ T2.1 Posts (list/search/filter/pagination/detail/delete)
     └─ T3.1 Composer cơ bản (text+1 ảnh FREE 30/th paywall cứng)
         └─ T3.2 Composer nâng cao (multi/video/schedule 10m–75d PRO)
              ├─ T4.1 Insights 7d/28d chart PRO
              ├─ T4.2 Billing PayOS 199k + webhook + quota reset
              └─ T4.3 (T4.4 polish + T4.3 deploy) — a11y, keyboard, Vercel env
```

## Tickets Detail

### T0.2 — Nền tảng DB + Core libs (hôm nay)
- **Schema Prisma:** User (fbUserId, name, email, avatar, plan FREE|PRO, planExpiresAt), Page (fbPageId, name, category, pictureUrl, accessTokenEncrypted, userId), Quota (userId, period YYYY-MM, count), Order (payosOrderCode, amount, status PENDING|PAID|CANCELLED, userId)
- **Libs:**
  - `lib/crypto.ts` — AES-256-GCM encrypt/decrypt bằng APP_SECRET (32 bytes hex/base64), API `encrypt(text):string` / `decrypt(cipher):string`
  - `lib/fb.ts` — Graph API v20 wrapper: `fbFetch(path, token, params)`, `exchangeLongLivedToken`, `getMe`, `getAccounts`, `getPagePosts`, `createPost`, `deletePost`, `getInsights`
  - `lib/auth.ts` — session cookie (jose JWT + httpOnly), `getSession()`, `requireSession()`
  - `lib/quota.ts` — `canPost(userId)`, `incrementQuota`, `getQuotaStatus`, `isPro(user)` + FREE 30/th check
  - `lib/payos.ts` — PayOS createPaymentLink + verifyWebhook
- **Middleware:** `middleware.ts` bảo vệ `/api/*` (trừ `/api/auth/*` + `/api/webhooks/*`)
- **Infra:** `.env.example`, `prisma.config`, `package.json` deps (prisma, @prisma/client, jose), `npm run build` xanh

### T1.1 — OAuth Facebook
- Routes: `GET /api/auth/facebook` (redirect dialog/oauth), `GET /api/auth/callback` (code→token→long-lived→me→upsert User→set cookie→redirect /dashboard), `POST /api/auth/logout`, `GET /api/me`
- Scopes: `pages_show_list,pages_read_engagement,pages_manage_posts,pages_read_user_content,public_profile,email` (need app review notes)
- Error handling: state CSRF, token exchange fail → 401

### T1.2 — Quản lý Page
- `GET /api/pages` → fb `me/accounts` + sync DB Page
- `POST /api/pages/active` { pageId } → set activePageId trong session/cookie
- UI: `/dashboard` layout (sidebar + Page switcher Cycle card 20px/24px), `/dashboard/pages` list

### T2.1 — Posts (list/search/filter/pagination/detail/delete)
- `GET /api/pages/[pageId]/posts?limit&after&before&q&type` → Graph `/{pageId}/posts?fields=...` + `/{pageId}/feed` fallback, filter client/server (All/Photo/Video/Link), cursor pagination
- `GET /api/pages/[pageId]/posts/[postId]` detail, `DELETE /api/pages/[pageId]/posts/[postId]`
- UI: `/dashboard/posts` grid/list + search + filter chips + pagination + detail drawer/modal, delete confirm

### T3.1 — Composer cơ bản (FREE)
- `POST /api/pages/[pageId]/posts` body {message, imageUrl? | imageBase64?} — quota check FREE 30/th → 402 {upgradeUrl:'/billing'}, 1 ảnh limit FREE
- Upload: `POST /api/upload` (lưu /tmp hoặc Vercel Blob stub dev)
- UI: `/dashboard/composer` textarea + 1 ảnh dropzone + preview + quota badge

### T3.2 — Composer nâng cao (PRO)
- Multi ảnh 4-10 (published vs unpublished → attached_media), video (upload chunked), link preview, `scheduled_publish_time` 10m–75d validation
- `POST /api/pages/[pageId]/posts` mở rộng: `scheduled_publish_time`, `attached_media[]`, `is_published:false`
- Gate: nếu FREE mà gửi multi/video/schedule → 402

### T4.1 — Insights (PRO)
- `GET /api/pages/[pageId]/insights?period=7d|28d` → Graph `/{pageId}/insights?metric=page_impressions,page_engaged_users,page_post_engagements` + post-level `post_impressions_unique`
- UI: `/dashboard/insights` chart SVG/Canvas (không thêm chart lib nặng — dùng SVG line), period toggle, stat cards
- Gate PRO

### T4.2 — Billing PayOS
- `POST /api/billing/create` → PayOS createPaymentLink 199k, return checkoutUrl
- `POST /api/webhooks/payos` → verify checksum, update Order PAID → User plan=PRO + planExpiresAt + reset quota
- `GET /api/billing/status` → {plan, quota, expiresAt}
- UI: `/billing` PayOS modal + status, `/api/*` 402 paywall UI “Nâng cấp PRO” (Deep Navy badge)

### T4.4/4.3 — Polish + Deploy
- a11y: focus ring `outline: 2px solid #0f1c41`, keyboard nav, aria-labels, skip link
- Vercel deploy: `vercel.json`, env mapping DATABASE_URL postgres, APP_SECRET, PAYOS_*, FACEBOOK_*
- README deploy instructions, E2E smoke

## Verification (mỗi ticket)
```bash
npm install
npx prisma generate && npx prisma db push  # dev SQLite
npx tsc --noEmit
npm run build
npm run lint
# smoke: curl /api/me 401 khi chưa login, /api/pages 401, quota 402
```

## Risks
- FB app chưa tạo → OAuth sẽ 400, cần Đại ca tạo app tại developers.facebook.com (APP_ID/SECRET) + add redirect URI `https://domain/api/auth/callback`
- PayOS sandbox keys cần Đại ca cung cấp để test webhook local (ngrok)
- SQLite dev vs Postgres prod — schema phải compatible (không dùng native enum lạ)
- Graph API permission review — `pages_manage_posts` cần app review trước khi public

## Decisions
- Default Đại ca chọn Full sequence → làm tuần tự, mỗi PR 1 ticket, không gộp.
- Bắt đầu T0.2 ngay trong turn này.

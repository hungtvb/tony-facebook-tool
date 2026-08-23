# Tony Facebook Tool — Upgrade Plan v1.1 (Hardening & Edge Cases)

> **For Hermes:** Dùng để tạo ticket Kanban, implement từng bước chặt chẽ.
> **Board:** `tony-facebook-tool` · **Repo:** https://github.com/hungtvb/tony-facebook-tool
> **Base đã xong:** T0.1→T4.4 + wording chuẩn + E2E 8 cases (ce2e6fc), build xanh, E2E xanh

**Goal:** Nâng cấp từng tính năng cho chặt chẽ, mượt mà, xử lý triệt để edge cases — từ UX loading/error/empty đến auth quota race, Graph API fail, webhook idempotency, timezone, rate limit.

**Architecture:** Giữ stack Next 16 + Prisma + jose + Graph v20, không thêm lib nặng. Mỗi upgrade ticket = 1 feature slice, TDD light, verify bằng `npm run build` + `npx playwright test` + curl API.

---

## Context hiện tại (2026-08-23)

- Kanban cũ 12 tickets T0.1→T4.4 đã code xong ngoài board (main có 7 commits wording + billing + E2E), nhưng board còn lệch: `done=1 ready=1 todo=10`. Không cần sửa ngược — tạo phase mới `U1→U10` chồng lên.
- Đã có: OAuth long-lived, Pages sync, Posts cursor, Composer FREE 1 ảnh + PRO multi/schedule, Insights 7d/28d, Billing PayOS mock, security headers, E2E 8 cases.
- Đã test: quota 402, authz 404, auth redirect 307, headers DENY/nosniff.

## Edge cases tổng hợp (theo tính năng)

### Auth (OAuth + Session)
- State CSRF hết hạn / sai → phải 400 + log, không crash
- User deny permission (`error=access_denied`) → về /login với banner rõ
- Token hết hạn / bị revoke (190) → middleware/session phải đá về login, clear cookie
- Concurrent login 2 tab, logout 1 tab → tab kia phải 401
- APP_SECRET đổi → old session phải invalid (jose verify fail)

### Pages
- User không có Page → empty state + CTA kết nối lại (đã có) nhưng cần re-sync sau khi tạo Page mới
- Page bị xóa khỏi FB → API 404, UI báo "Page không còn tồn tại"
- PictureUrl null → fallback avatar chữ cái (đã có)
- Rate limit Graph → retry + backoff + banner "Thử lại sau"

### Posts
- Cursor after/before invalid/expired → fallback page 1
- Filter ra 0 kết quả → empty + gợi ý đổi filter
- Message chứa XSS (`<script>`) → phải escape, không `dangerouslySetInnerHTML`
- Delete không sở hữu / đã xóa → 404/400 rõ, không 500
- Network fail khi load → retry button + toast
- Page có 0 post → empty khác với filter 0

### Composer
- Quota race: 2 tab cùng POST khi còn 1 slot → 1 pass 1 phải 402 (cần transaction / unique check)
- Ảnh >8MB, type không phải image, base64 corrupt → 413/400 rõ
- Multi 10 ảnh nhưng 1 ảnh upload fail → phải rollback hoặc báo partial
- Schedule: đúng 10m, 75d biên, past time, timezone local vs UTC, publish_time phải unix sec
- Link invalid, không có preview → vẫn cho đăng text-only
- Draft: user gõ dở → F5 mất → cần autosave localStorage (nice-to-have)

### Insights
- FREE gọi → 402 (đã có), nhưng UI cần không flash chart trước khi báo
- Graph trả rỗng (Page mới) → empty chart + tip "Cần 7 ngày data"
- Period switch 7d↔28d → không fetch duplicate khi click liên tục (debounce/abort)
- Permission thiếu `read_insights` → Graph 403 → UI báo "Cần phê duyệt quyền"

### Billing
- Webhook PayOS duplicate (retry) → phải idempotent (check Order.status PAID trước khi update)
- Signature sai → 401, không đổi plan
- Order not found → 404, không 500
- Quota reset: đúng 00:00 VN mỗi tháng, không double reset nếu cron chạy 2 lần
- User PRO hết hạn → tự về FREE, composer/insight gate lại

### Global
- Rate limit API (abuse) → 429 + Retry-After
- Offline → UI báo "Mất kết nối"
- A11y: focus ring, ESC đóng modal, aria-live cho toast

---

## Tickets đề xuất (U1→U10)

### U1: Auth hardening — OAuth & session edge
**Priority 1** — Body: files `app/api/auth/facebook|callback|logout`, `lib/auth.ts`, `middleware.ts`, `app/login/page.tsx`. Verify: state hết hạn → 400, deny → login banner, token 190 → 401 redirect, logout clear cookie cả 2 tab, `npx playwright test` auth cases pass.

### U2: Pages robustness
**P1** — Files `app/api/pages/route.ts`, `app/dashboard/PagesClient.tsx`, `lib/fb.ts`. Verify: empty→CTA, page deleted→404 banner, rate limit → retry, picture null fallback, re-sync giữ active.

### U3: Posts listing — filter/search/pagination chặt
**P1** — Files `app/api/pages/[pageId]/posts/*`, `app/dashboard/posts/PostsClient.tsx`, `app/dashboard/posts/page.tsx`. Verify: cursor invalid→page1, filter 0→empty gợi ý, XSS escape, network fail→retry, 0 post vs filter 0 phân biệt.

### U4: Composer — quota & upload edge
**P1** — Files `app/api/pages/[pageId]/composer/route.ts`, `app/dashboard/composer/ComposerClient.tsx`, `lib/quota.ts`. Verify: race 2 POST 1 slot → 1×402, ảnh >8MB→413, type sai→400, base64 corrupt→400, partial upload→rollback.

### U5: Schedule hardening — timezone & biên
**P1** — Files composer route + ComposerClient datetime-local. Verify: 9m→400, 10m→ok, 75d→ok, 76d→400, past→400, timezone VN→unix sec đúng, UI hiện giờ VN.

### U6: Insights — empty/permission/loading
**P2** — Files `app/api/pages/[pageId]/insights/route.ts`, `app/dashboard/insights/InsightsClient.tsx`, `page.tsx`. Verify: FREE→402 trước chart, empty→tip, 403→permission banner, abort duplicate fetch.

### U7: Billing — webhook idempotency & quota reset
**P1** — Files `app/api/billing/create/route.ts`, `app/api/webhooks/payos/route.ts`, `lib/payos.ts`, cron reset. Verify: duplicate webhook→idempotent, sig sai→401, order not found→404, reset cron idempotent, PRO hết hạn→FREE.

### U8: Global UX — loading/error/offline/a11y
**P2** — Files `app/globals.css`, tất cả Clients (skeleton, toast, error boundary), middleware. Verify: skeleton khi load, toast aria-live, ESC đóng modal, focus-visible, offline banner.

### U9: Security — rate limit + sanitize + headers
**P1** — Files `middleware.ts`, `next.config.ts`, tất cả API routes. Verify: 429 khi spam, XSS không execute, headers DENY/nosniff/Referrer đã có (giữ), CSRF state 600s.

### U10: E2E mở rộng — phủ edge cases mới
**P2** — Files `e2e/app.spec.ts`, `playwright.config.ts`. Verify: thêm 6 cases (quota race, schedule biên, insights empty, page deleted, webhook idempotent, offline) → 14 passed.

---

## Files likely to change
- `app/api/auth/*`, `lib/auth.ts`, `middleware.ts`
- `app/api/pages/*`, `lib/fb.ts`, `lib/quota.ts`, `lib/payos.ts`
- `app/dashboard/*` (PagesClient, PostsClient, ComposerClient, InsightsClient + pages)
- `app/billing/*`, `app/api/billing/*`, `app/api/webhooks/payos/*`
- `e2e/app.spec.ts`, `playwright.config.ts`, `next.config.ts`, `app/globals.css`

## Tests / validation (mỗi ticket)
```bash
npm run build
npx playwright test --reporter=list
curl -s -I http://localhost:3456/ | grep -i x-frame  # DENY
curl -s -b "__tony_session=..." http://localhost:3456/api/pages/<id>/posts | jq
```

## Risks
- Graph API thay đổi fields → cần pin v20 + fallback
- PayOS sandbox chưa có keys thật → mock vẫn pass, prod cần keys
- Quota race cần DB transaction — SQLite dev khác Postgres prod (dùng Prisma transaction)

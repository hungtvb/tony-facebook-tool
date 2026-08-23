import { test, expect } from "@playwright/test";
import { createHash, randomBytes, createCipheriv } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import * as jose from "jose";

const APP_SECRET = process.env.APP_SECRET ?? "dev-app-secret-32-chars-minimum-please-change-me";

function enc(s: string) {
  const k = createHash("sha256").update(APP_SECRET).digest();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const e = Buffer.concat([c.update(s, "utf8"), c.final()]);
  const t = c.getAuthTag();
  return Buffer.concat([iv, t, e]).toString("base64");
}

async function seedDemo() {
  const prisma = new PrismaClient();
  const user = await prisma.user.upsert({
    where: { fbUserId: "e2e-demo" },
    update: { name: "E2E Đại ca", plan: "FREE", activePageId: "e2e_page_1" },
    create: { fbUserId: "e2e-demo", name: "E2E Đại ca", email: "e2e@tony.local", plan: "FREE", activePageId: "e2e_page_1", accessTokenEncrypted: enc("fake-token") },
  });
  await prisma.page.upsert({
    where: { fbPageId: "e2e_page_1" },
    update: { name: "E2E Demo Page", category: "Demo", userId: user.id, accessTokenEncrypted: enc("fake-token") },
    create: { fbPageId: "e2e_page_1", name: "E2E Demo Page", category: "Demo", userId: user.id, accessTokenEncrypted: enc("fake-token") },
  });
  const period = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
  await prisma.quota.upsert({ where: { userId_period: { userId: user.id, period } }, update: { count: 3 }, create: { userId: user.id, period, count: 3 } });
  await prisma.$disconnect();
  return user;
}

async function makeSession(userId: string) {
  const secret = new TextEncoder().encode(APP_SECRET.padEnd(32, "0").slice(0, 64));
  return await new jose.SignJWT({ userId, fbUserId: "e2e-demo", name: "E2E Đại ca", plan: "FREE", activePageId: "e2e_page_1" })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(secret);
}

test.describe("E2E Tony Facebook Tool", () => {
  let sessionCookie: string;

  test.beforeAll(async () => {
    const user = await seedDemo();
    const token = await makeSession(user.id);
    sessionCookie = `__tony_session=${token}`;
  });

  test("landing + login wording", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("gọn, nhanh, đúng việc.")).toBeVisible();
    await expect(page.getByText("Miễn phí 30 bài/tháng")).toBeVisible();
    await page.goto("/login");
    await expect(page.getByText("Kết nối Facebook để bắt đầu")).toBeVisible();
    await expect(page.getByText("Tiếp tục với Facebook")).toBeVisible();
  });

  test("dashboard requires auth → redirect to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("dashboard with session shows Page + billing link", async ({ page, context }) => {
    await context.addCookies([{ name: "__tony_session", value: sessionCookie.split("=")[1]!, domain: "localhost", path: "/" }]);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: /Chào E2E Đại ca/ })).toBeVisible({ timeout: 8000 });
    // nav wording đã đổi: Gói & thanh toán thay Billing
    await expect(page.getByRole("link", { name: "Gói & thanh toán" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Bài viết" })).toBeVisible();
  });

  test("billing page wording", async ({ page }) => {
    await page.goto("/billing");
    await expect(page.getByRole("heading", { name: "Gói & thanh toán" })).toBeVisible();
    await expect(page.getByText("199.000đ", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Miễn phí").first()).toBeVisible();
  });

  test("security headers present", async ({ request }) => {
    const r = await request.get("/");
    const h = r.headers();
    // Playwright lower-cases headers; Next may send as-is — accept either
    expect((h["x-frame-options"] ?? h["X-Frame-Options"])?.toUpperCase()).toBe("DENY");
    expect((h["x-content-type-options"] ?? h["X-Content-Type-Options"])?.toLowerCase()).toBe("nosniff");
  });

  test("authz: Bob cannot access E2E page", async ({ request }) => {
    // create Bob session on the fly via DB + jose
    const prisma = new PrismaClient();
    const bob = await prisma.user.upsert({
      where: { fbUserId: "e2e-bob" },
      update: {},
      create: { fbUserId: "e2e-bob", name: "Bob", plan: "FREE", accessTokenEncrypted: enc("x") },
    });
    const secret = new TextEncoder().encode(APP_SECRET.padEnd(32, "0").slice(0, 64));
    const tok = await new jose.SignJWT({ userId: bob.id, fbUserId: "e2e-bob", name: "Bob", plan: "FREE" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(secret);
    await prisma.$disconnect();
    const resp = await request.get("/api/pages/e2e_page_1/posts", { headers: { Cookie: `__tony_session=${tok}` } });
    expect(resp.status()).toBe(404);
    // cleanup
    const p2 = new PrismaClient();
    await p2.user.delete({ where: { id: bob.id } }).catch(() => {});
    await p2.$disconnect();
  });

  test("quota gates: multi + schedule + insights → 402", async ({ request }) => {
    const headers = { Cookie: sessionCookie, "Content-Type": "application/json" as const };
    const r1 = await request.post("/api/pages/e2e_page_1/composer", { headers, data: { message: "x", imagesBase64: ["a", "b"] } });
    expect(r1.status()).toBe(402);
    const future = Math.floor(Date.now() / 1000) + 3600;
    const r2 = await request.post("/api/pages/e2e_page_1/composer", { headers, data: { message: "x", scheduled_publish_time: future } });
    expect(r2.status()).toBe(402);
    const r3 = await request.get("/api/pages/e2e_page_1/insights?period=7d", { headers: { Cookie: sessionCookie } });
    expect(r3.status()).toBe(402);
  });

  test("paywall 30/30 blocks next post", async ({ request }) => {
    const prisma = new PrismaClient();
    const u = await prisma.user.findFirst({ where: { fbUserId: "e2e-demo" } });
    const period = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    await prisma.quota.upsert({ where: { userId_period: { userId: u!.id, period } }, update: { count: 30 }, create: { userId: u!.id, period, count: 30 } });
    await prisma.$disconnect();
    const r = await request.post("/api/pages/e2e_page_1/composer", { headers: { Cookie: sessionCookie, "Content-Type": "application/json" }, data: { message: "hello" } });
    expect(r.status()).toBe(402);
    expect((await r.json()).error).toMatch(/30 bài/);
    // restore 3
    const p2 = new PrismaClient();
    await p2.quota.update({ where: { userId_period: { userId: u!.id, period } }, data: { count: 3 } });
    await p2.$disconnect();
  });
});

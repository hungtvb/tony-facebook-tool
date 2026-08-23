import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { isPro } from "@/lib/quota";
import { FbError, getPageInsights } from "@/lib/fb";

export async function GET(req: NextRequest, { params }: { params: Promise<{ pageId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { pageId } = await params;
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (!isPro(user.plan, user.planExpiresAt)) {
    return NextResponse.json({ error: "Thống kê chỉ dành cho gói PRO — hãy nâng cấp để xem.", upgradeUrl: "/billing" }, { status: 402 });
  }
  const period = req.nextUrl.searchParams.get("period") === "28d" ? "28d" : "7d";
  const days = period === "28d" ? 28 : 7;

  const page = await db.page.findFirst({ where: { fbPageId: pageId, userId: s.userId } });
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });
  let token: string;
  try {
    token = decrypt(page.accessTokenEncrypted);
  } catch {
    return NextResponse.json({ error: "Token decrypt failed" }, { status: 401 });
  }

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().slice(0, 10);
  const untilStr = new Date().toISOString().slice(0, 10);

  try {
    // FB metrics: page_impressions (day), page_engaged_users (day), page_post_engagements (day)
    const metrics = "page_impressions,page_engaged_users,page_post_engagements";
    const res = await getPageInsights(pageId, token, { metric: metrics, period: "day", since: sinceStr, until: untilStr });
    // Normalize to array of { date, impressions, engaged, engagements }
    const byDate: Record<string, { impressions: number; engaged: number; engagements: number }> = {};
    for (const serie of res.data ?? []) {
      for (const v of serie.values ?? []) {
        const d = (v.end_time ?? "").slice(0, 10);
        if (!d) continue;
        if (!byDate[d]) byDate[d] = { impressions: 0, engaged: 0, engagements: 0 };
        if (serie.name === "page_impressions") byDate[d].impressions = Number(v.value) || 0;
        if (serie.name === "page_engaged_users") byDate[d].engaged = Number(v.value) || 0;
        if (serie.name === "page_post_engagements") byDate[d].engagements = Number(v.value) || 0;
      }
    }
    const sorted = Object.keys(byDate).sort();
    const chart = sorted.map((d) => ({ date: d, ...byDate[d] }));
    const totals = chart.reduce((acc, cur) => ({ impressions: acc.impressions + cur.impressions, engaged: acc.engaged + cur.engaged, engagements: acc.engagements + cur.engagements }), { impressions: 0, engaged: 0, engagements: 0 });
    return NextResponse.json({ period, days, chart, totals, raw: res.data });
  } catch (e) {
    if (e instanceof FbError) {
      if (e.status === 403 || e.status === 400) {
        const needsPerm = e.message?.toLowerCase().includes("permission") || e.fbCode === 200 || e.fbCode === 10;
        return NextResponse.json({ error: needsPerm ? "Cần Facebook phê duyệt quyền xem thống kê (read_insights). Vui lòng đảm bảo Page đã được cấp quyền." : e.message, code: needsPerm ? "needs_permission" : e.fbCode }, { status: needsPerm ? 403 : e.status });
      }
      if (e.fbCode === 190) return NextResponse.json({ error: "Phiên Facebook hết hạn.", code: "fb_token_expired" }, { status: 401 });
      if (e.status === 429) return NextResponse.json({ error: "Facebook đang giới hạn tần suất.", code: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } as unknown as Record<string,string> });
      return NextResponse.json({ error: e.message, code: e.fbCode }, { status: e.status });
    }
    return NextResponse.json({ error: e instanceof Error ? e.message : "insights failed" }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import db from "@/lib/db";
import { getQuotaStatus } from "@/lib/quota";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const quota = await getQuotaStatus(user.id, user.plan, user.planExpiresAt);
  return NextResponse.json({
    id: user.id,
    fbUserId: user.fbUserId,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    plan: quota.plan,
    planExpiresAt: user.planExpiresAt,
    activePageId: user.activePageId,
    quota,
  });
}

import db from "./db";

export const FREE_MONTHLY_LIMIT = 30;

export function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function isPro(plan: string, expiresAt?: Date | null): boolean {
  if (plan !== "PRO") return false;
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() > Date.now();
}

export async function getQuotaCount(userId: string, period = currentPeriod()): Promise<number> {
  const q = await db.quota.findUnique({ where: { userId_period: { userId, period } } });
  return q?.count ?? 0;
}

export async function canPost(
  userId: string,
  plan: string,
  planExpiresAt?: Date | null
): Promise<{ allowed: boolean; count: number; limit: number | null; period: string }> {
  const period = currentPeriod();
  const count = await getQuotaCount(userId, period);
  if (isPro(plan, planExpiresAt)) return { allowed: true, count, limit: null, period };
  return { allowed: count < FREE_MONTHLY_LIMIT, count, limit: FREE_MONTHLY_LIMIT, period };
}

export async function incrementQuota(userId: string, period = currentPeriod()): Promise<number> {
  const q = await db.quota.upsert({
    where: { userId_period: { userId, period } },
    update: { count: { increment: 1 } },
    create: { userId, period, count: 1 },
  });
  return q.count;
}

export async function getQuotaStatus(userId: string, plan: string, planExpiresAt?: Date | null) {
  const period = currentPeriod();
  const count = await getQuotaCount(userId, period);
  const pro = isPro(plan, planExpiresAt);
  return {
    period,
    count,
    limit: pro ? null : FREE_MONTHLY_LIMIT,
    remaining: pro ? null : Math.max(0, FREE_MONTHLY_LIMIT - count),
    plan: pro ? "PRO" : "FREE",
  };
}

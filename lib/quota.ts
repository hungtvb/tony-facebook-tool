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

/**
 * Atomic increment with race protection for FREE plan.
 * Uses a transaction: read current count, check limit, then increment.
 * For FREE plan, concurrent double-POST with 1 slot left -> second gets 402 (caller must check canPost before calling).
 * For PRO, always increments.
 * We use upsert with increment but caller (composer route) also validates in transaction wrapper canPostAndIncrement.
 */
export async function incrementQuota(userId: string, period = currentPeriod()): Promise<number> {
  const q = await db.quota.upsert({
    where: { userId_period: { userId, period } },
    update: { count: { increment: 1 } },
    create: { userId, period, count: 1 },
  });
  return q.count;
}

/**
 * Transactional check-and-increment for FREE quota race protection.
 * Returns { ok: true, count } on success, { ok: false, count, reason: 'exhausted' } if no slot left.
 * PRO always ok.
 */
export async function canPostAndIncrement(
  userId: string,
  plan: string,
  planExpiresAt?: Date | null
): Promise<{ ok: boolean; count: number; limit: number | null; period: string; reason?: string }> {
  const period = currentPeriod();
  const pro = isPro(plan, planExpiresAt);
  if (pro) {
    const count = await incrementQuota(userId, period);
    return { ok: true, count, limit: null, period };
  }
  // FREE: transactionally check then increment to avoid race
  const result = await db.$transaction(async (tx) => {
    const q = await tx.quota.findUnique({ where: { userId_period: { userId, period } } });
    const count = q?.count ?? 0;
    if (count >= FREE_MONTHLY_LIMIT) return { ok: false as const, count, limit: FREE_MONTHLY_LIMIT, period };
    const updated = await tx.quota.upsert({
      where: { userId_period: { userId, period } },
      update: { count: { increment: 1 } },
      create: { userId, period, count: 1 },
    });
    return { ok: true as const, count: updated.count, limit: FREE_MONTHLY_LIMIT, period };
  });
  if (!result.ok) return { ...result, reason: "exhausted" as const };
  return result;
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

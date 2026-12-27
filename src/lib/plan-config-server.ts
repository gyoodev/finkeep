import type { Firestore } from 'firebase-admin/firestore';
import {
  normalizePlanTier,
  resolvePlanPricing,
  type EffectivePlanPricing,
  type PlanTier,
} from '@/lib/plans';

function documentTier(id: string, data: unknown): PlanTier | null {
  if (!data || typeof data !== 'object') return normalizePlanTier(id);
  const record = data as Record<string, unknown>;
  return normalizePlanTier(record.tier) ?? normalizePlanTier(record.name) ?? normalizePlanTier(id);
}

/**
 * Read the admin-managed plan document for a tier so billing period and
 * promotional pricing changes take effect for new checkouts and expiries.
 * Only use catalog defaults after a successful read finds no matching plan.
 */
export async function loadPlanPricing(
  db: Firestore,
  tier: PlanTier,
): Promise<EffectivePlanPricing> {
  if (tier === 'free') return resolvePlanPricing(null, tier);
  const snapshot = await db.collection('plans').get();
  const match = snapshot.docs.find((doc) => documentTier(doc.id, doc.data()) === tier);
  return resolvePlanPricing(match?.data() ?? null, tier);
}

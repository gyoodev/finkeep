import {
  PLAN_CATALOG,
  PLAN_ORDER,
  normalizeBillingInterval,
  normalizePromoPercent,
  type BillingInterval,
  type PlanTier,
} from '@/lib/plans';

export type PlanSeed = {
  tier: PlanTier;
  name: string;
  description: string;
  price: number;
  priceMonthly: number;
  priceYearly: number;
  interval: BillingInterval;
  promoEnabled: boolean;
  promoPercent: number;
  features: string[];
  isPopular: boolean;
};

export const PLAN_SEEDS: PlanSeed[] = PLAN_ORDER.map((tier) => {
  const plan = PLAN_CATALOG[tier];
  return {
    tier,
    name: plan.name,
    description: plan.description,
    price: plan.price,
    priceMonthly: plan.priceMonthly ?? plan.price,
    priceYearly: plan.priceYearly ?? plan.price,
    interval: normalizeBillingInterval(plan.interval),
    promoEnabled: Boolean(plan.promoEnabled),
    promoPercent: normalizePromoPercent(plan.promoPercent),
    features: [...plan.features],
    isPopular: plan.isPopular,
  };
});

export function matchesPlanSeed(data: unknown, seed: Pick<PlanSeed, 'tier' | 'name'>) {
  if (!data || typeof data !== 'object') return false;
  const record = data as { tier?: unknown; name?: unknown };
  const tier = typeof record.tier === 'string' ? record.tier.trim().toLowerCase() : '';
  const name = typeof record.name === 'string' ? record.name.trim().toLowerCase() : '';
  return tier === seed.tier || name === seed.name.toLowerCase();
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_MIN_PLAN,
  PLAN_CATALOG,
  PLAN_COMPARISON,
  PLAN_LIMITS,
  PLAN_ORDER,
  REQUIRED_PLAN_FOR_FLOW,
  applyPlanPromotion,
  normalizeBillingInterval,
  normalizePlan,
  normalizePlanTier,
  normalizePromoPercent,
  planAtLeast,
  planHas,
  planPeriodEnd,
  planPriceLabel,
  planTermMonths,
  resolvePlanPricing,
  resolveSubscriptionPlan,
} from '../src/lib/plans';

test('plan tiers unlock features progressively', () => {
  assert.equal(planHas('free', 'deepDive'), false);
  assert.equal(planHas('pro', 'deepDive'), true);
  assert.equal(planHas('pro', 'portfolioXray'), true);
  assert.equal(planHas('pro', 'advancedAI'), false);
  assert.equal(planHas('ultra', 'advancedAI'), true);
  assert.equal(planHas('ultra', 'debtOptimizer'), true);
  assert.equal(planHas('ultra', 'advisorReport'), true);
  assert.equal(planAtLeast('pro', 'pro'), true);
  assert.equal(planAtLeast('pro', 'ultra'), false);
  assert.equal(planAtLeast('ultra', 'pro'), true);
  for (const feature of Object.keys(FEATURE_MIN_PLAN) as (keyof typeof FEATURE_MIN_PLAN)[]) {
    const required = FEATURE_MIN_PLAN[feature];
    assert.equal(planHas(required, feature), true);
    assert.equal(planHas('free', feature), false);
  }
  assert.ok(PLAN_LIMITS.free.ai < PLAN_LIMITS.pro.ai);
  assert.ok(PLAN_LIMITS.pro.ai < PLAN_LIMITS.ultra.ai);
  assert.ok(PLAN_LIMITS.free.scans < PLAN_LIMITS.pro.scans);
  assert.ok(PLAN_LIMITS.pro.scans < PLAN_LIMITS.ultra.scans);
  assert.equal(PLAN_LIMITS.pro.accounts, Infinity);
  assert.equal(PLAN_LIMITS.ultra.budgets, Infinity);
});

test('plan catalog and comparison cover all tiers', () => {
  assert.deepEqual(PLAN_ORDER, ['free', 'pro', 'ultra']);
  for (const tier of PLAN_ORDER) {
    const plan = PLAN_CATALOG[tier];
    assert.equal(plan.tier, tier);
    assert.ok(plan.features.length > 0);
    assert.ok(plan.price >= 0);
  }
  assert.ok(PLAN_CATALOG.pro.price > PLAN_CATALOG.free.price);
  assert.ok(PLAN_CATALOG.ultra.price > PLAN_CATALOG.pro.price);
  for (const row of PLAN_COMPARISON) {
    assert.ok(row.free && row.pro && row.ultra, `comparison row missing values: ${row.feature}`);
  }
  assert.equal(REQUIRED_PLAN_FOR_FLOW.advisorReport, 'pro');
  assert.equal(REQUIRED_PLAN_FOR_FLOW.advancedAI, 'ultra');
});

test('one-time plans expose their active period', () => {
  assert.equal(planTermMonths('free'), null);
  assert.equal(planTermMonths('pro'), 1);
  assert.equal(planTermMonths('ultra'), 12);
  assert.equal(planTermMonths('pro', 'year'), 12);
  assert.equal(planTermMonths('ultra', 'month'), 1);
  const start = new Date('2026-01-31T12:00:00.000Z');
  assert.equal(planPeriodEnd('pro', start)?.toISOString(), '2026-02-28T12:00:00.000Z');
  assert.equal(planPeriodEnd('ultra', start)?.toISOString(), '2027-01-31T12:00:00.000Z');
  assert.equal(planPeriodEnd('pro', start, 'year')?.toISOString(), '2027-01-31T12:00:00.000Z');
  assert.equal(planPeriodEnd('ultra', start, 'month')?.toISOString(), '2026-02-28T12:00:00.000Z');
});

test('plan pricing resolves monthly/yearly prices, legacy documents and periods', () => {
  const pro = resolvePlanPricing(null, 'pro');
  assert.equal(pro.interval, 'month');
  assert.equal(pro.priceMonthly, 14.99);
  assert.equal(pro.priceYearly, 149.9);
  assert.equal(pro.listPrice, 14.99);
  assert.equal(pro.finalPrice, 14.99);
  assert.equal(pro.promoEnabled, false);
  assert.equal(planPriceLabel('pro'), '$14.99');
  assert.equal(planPriceLabel('pro', 'year'), '$149.90');

  const legacy = resolvePlanPricing({ price: 20, interval: 'year' }, 'pro');
  assert.equal(legacy.interval, 'year');
  assert.equal(legacy.priceMonthly, 20);
  assert.equal(legacy.priceYearly, 20);
  assert.equal(legacy.listPrice, 20);
  assert.equal(legacy.finalPrice, 20);

  const modern = resolvePlanPricing(
    {
      price: 10,
      priceMonthly: 10,
      priceYearly: 99.99,
      interval: 'year',
      promoEnabled: true,
      promoPercent: 20,
    },
    'pro',
  );
  assert.equal(modern.interval, 'year');
  assert.equal(modern.priceMonthly, 10);
  assert.equal(modern.priceYearly, 99.99);
  assert.equal(modern.listPrice, 99.99);
  assert.equal(modern.finalPrice, 79.99);
  assert.equal(modern.discountAmount, 20);
  assert.equal(modern.promoPercent, 20);

  const free = resolvePlanPricing({ price: 99, priceMonthly: 5, priceYearly: 50 }, 'free');
  assert.equal(free.priceMonthly, 0);
  assert.equal(free.priceYearly, 0);
  assert.equal(free.finalPrice, 0);
});

test('promotion percentages are clamped and prices round to cents', () => {
  assert.equal(normalizePromoPercent('25'), 25);
  assert.equal(normalizePromoPercent(-5), 0);
  assert.equal(normalizePromoPercent(150), 100);
  assert.equal(normalizePromoPercent('not a number'), 0);
  assert.equal(normalizePromoPercent(12.345), 12.35);
  assert.equal(applyPlanPromotion(14.99, true, 20), 11.99);
  assert.equal(applyPlanPromotion(14.99, false, 20), 14.99);
  assert.equal(applyPlanPromotion(14.99, true, 0), 14.99);
  assert.equal(applyPlanPromotion(14.99, true, 100), 0);
  assert.equal(applyPlanPromotion(0, true, 20), 0);
  assert.equal(normalizeBillingInterval('year'), 'year');
  assert.equal(normalizeBillingInterval('weekly', 'year'), 'year');
  assert.equal(normalizePlanTier(' Plus '), 'pro');
  assert.equal(normalizePlanTier('starter'), null);
});

test('subscription documents resolve tiered and legacy plans', () => {
  assert.equal(normalizePlan(' Plus '), 'pro');
  assert.equal(normalizePlan('Ultra'), 'ultra');
  assert.equal(normalizePlan('bogus'), 'free');
  assert.equal(resolveSubscriptionPlan(null), 'free');
  assert.equal(resolveSubscriptionPlan({ pro: true }), 'pro');
  assert.equal(resolveSubscriptionPlan({ status: 'active', plan: 'plus', pro: true }), 'pro');
  assert.equal(resolveSubscriptionPlan({ status: 'trialing', tier: 'pro' }), 'pro');
  assert.equal(resolveSubscriptionPlan({ status: 'active', plan: 'ultra' }), 'ultra');
  assert.equal(resolveSubscriptionPlan({ status: 'active', plan: 'free', pro: false }), 'free');
  assert.equal(resolveSubscriptionPlan({ status: 'canceled', plan: 'pro', pro: true }), 'free');
  assert.equal(resolveSubscriptionPlan({ status: 'past_due', plan: 'pro' }), 'free');
  assert.equal(resolveSubscriptionPlan({ plan: 'pro' }), 'pro');
  assert.equal(
    resolveSubscriptionPlan({ status: 'active', plan: 'pro', expiresAt: '2020-01-01T00:00:00.000Z' }),
    'free',
  );
  assert.equal(
    resolveSubscriptionPlan({ status: 'active', plan: 'pro', expiresAt: '2999-01-01T00:00:00.000Z' }),
    'pro',
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_MIN_PLAN,
  PLAN_CATALOG,
  PLAN_COMPARISON,
  PLAN_LIMITS,
  PLAN_ORDER,
  REQUIRED_PLAN_FOR_FLOW,
  normalizePlan,
  planAtLeast,
  planHas,
  planPeriodEnd,
  planTermMonths,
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
  const start = new Date('2026-01-31T12:00:00.000Z');
  assert.equal(planPeriodEnd('pro', start)?.toISOString(), '2026-02-28T12:00:00.000Z');
  assert.equal(planPeriodEnd('ultra', start)?.toISOString(), '2027-01-31T12:00:00.000Z');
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

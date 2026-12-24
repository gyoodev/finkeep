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
  resolveSubscriptionPlan,
} from '../src/lib/plans';

test('plan tiers unlock features progressively', () => {
  assert.equal(planHas('free', 'deepDive'), false);
  assert.equal(planHas('plus', 'deepDive'), true);
  assert.equal(planHas('plus', 'portfolioXray'), false);
  assert.equal(planHas('pro', 'portfolioXray'), true);
  assert.equal(planHas('pro', 'debtOptimizer'), true);
  assert.equal(planHas('pro', 'advisorReport'), true);
  assert.equal(planAtLeast('plus', 'plus'), true);
  assert.equal(planAtLeast('plus', 'pro'), false);
  assert.equal(planAtLeast('pro', 'plus'), true);
  for (const feature of Object.keys(FEATURE_MIN_PLAN) as (keyof typeof FEATURE_MIN_PLAN)[]) {
    const required = FEATURE_MIN_PLAN[feature];
    assert.equal(planHas(required, feature), true);
    assert.equal(planHas('free', feature), false);
  }
  assert.ok(PLAN_LIMITS.free.ai < PLAN_LIMITS.plus.ai);
  assert.ok(PLAN_LIMITS.plus.ai < PLAN_LIMITS.pro.ai);
  assert.ok(PLAN_LIMITS.free.scans < PLAN_LIMITS.plus.scans);
  assert.ok(PLAN_LIMITS.plus.scans < PLAN_LIMITS.pro.scans);
  assert.equal(PLAN_LIMITS.plus.accounts, Infinity);
  assert.equal(PLAN_LIMITS.pro.budgets, Infinity);
});

test('plan catalog and comparison cover all tiers', () => {
  assert.deepEqual(PLAN_ORDER, ['free', 'plus', 'pro']);
  for (const tier of PLAN_ORDER) {
    const plan = PLAN_CATALOG[tier];
    assert.equal(plan.tier, tier);
    assert.ok(plan.features.length > 0);
    assert.ok(plan.price >= 0);
  }
  assert.ok(PLAN_CATALOG.plus.price > PLAN_CATALOG.free.price);
  assert.ok(PLAN_CATALOG.pro.price > PLAN_CATALOG.plus.price);
  for (const row of PLAN_COMPARISON) {
    assert.ok(row.free && row.plus && row.pro, `comparison row missing values: ${row.feature}`);
  }
  assert.equal(REQUIRED_PLAN_FOR_FLOW.advisorReport, 'pro');
});

test('subscription documents resolve tiered and legacy plans', () => {
  assert.equal(normalizePlan(' Plus '), 'plus');
  assert.equal(normalizePlan('bogus'), 'free');
  assert.equal(resolveSubscriptionPlan(null), 'free');
  assert.equal(resolveSubscriptionPlan({ pro: true }), 'pro');
  assert.equal(resolveSubscriptionPlan({ status: 'active', plan: 'plus', pro: true }), 'plus');
  assert.equal(resolveSubscriptionPlan({ status: 'trialing', tier: 'pro' }), 'pro');
  assert.equal(resolveSubscriptionPlan({ status: 'active', plan: 'free', pro: false }), 'free');
  assert.equal(resolveSubscriptionPlan({ status: 'canceled', plan: 'pro', pro: true }), 'free');
  assert.equal(resolveSubscriptionPlan({ status: 'past_due', plan: 'plus' }), 'free');
  assert.equal(resolveSubscriptionPlan({ plan: 'pro' }), 'pro');
});

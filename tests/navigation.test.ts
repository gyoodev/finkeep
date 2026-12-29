import test from 'node:test';
import assert from 'node:assert/strict';
import { groups, navigationAccess } from '../src/components/main-nav';
import { requiredToolForHref } from '../src/lib/app-settings';
import { resolveSubscriptionPlan } from '../src/lib/plans';

test('paid navigation follows plan access and preserves free tools', () => {
  const expired = resolveSubscriptionPlan({ status: 'active', plan: 'ultra', expiresAt: '2020-01-01' });
  const items = Object.values(groups).flat();
  assert.ok(items.some(item => item.feature === 'customReporting'));
  assert.ok(items.some(item => item.feature === 'forecasts'));
  for (const item of items) {
    const unlocked = { required: null, href: item.href };
    assert.deepEqual(navigationAccess(item, 'ultra'), unlocked);
    if (!item.feature) {
      assert.deepEqual(navigationAccess(item, 'free'), unlocked);
      continue;
    }
    const required = ['customReporting', 'runway', 'growth', 'ultraToolkit'].includes(item.feature) ? 'ultra' : 'pro';
    const locked = { required, href: '/dashboard/pricing' };
    assert.deepEqual(navigationAccess(item, 'free'), locked);
    assert.deepEqual(navigationAccess(item, expired), locked);
    assert.deepEqual(navigationAccess(item, 'pro'), required === 'ultra' ? locked : unlocked);
    assert.ok(requiredToolForHref(item.href));
  }
});

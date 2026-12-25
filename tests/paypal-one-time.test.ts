import test from 'node:test';
import assert from 'node:assert/strict';
import type { Firestore } from 'firebase-admin/firestore';
import { applyPayPalSubscription, type PayPalSubscription } from '../src/lib/paypal';

type Stored = Record<string, unknown>;

function fakeFirestore() {
  const docs = new Map<string, Stored>();
  const ref = (collection: string, id: string) => {
    const path = `${collection}/${id}`;
    return {
      id,
      path,
      get: async () => ({
        exists: docs.has(path),
        data: () => (docs.has(path) ? structuredClone(docs.get(path)) : undefined),
      }),
      set: async (data: Stored, options?: { merge?: boolean }) => {
        docs.set(path, options?.merge ? { ...(docs.get(path) || {}), ...data } : data);
      },
      update: async (data: Stored) => {
        docs.set(path, { ...(docs.get(path) || {}), ...data });
      },
    };
  };
  const db = {
    collection: (name: string) => ({
      doc: (id: string) => ref(name, id),
      where: () => ({
        limit: () => ({
          get: async () => ({ docs: [] }),
        }),
      }),
    }),
    runTransaction: async <T>(run: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (target: { get: () => Promise<unknown> }) => target.get(),
        set: (target: { path: string }, data: Stored) => {
          docs.set(target.path, data);
        },
      };
      return run(tx);
    },
  };
  return { db: db as unknown as Firestore, docs };
}

function withPayPalEnv(run: () => Promise<void>) {
  const keys = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_PRO_PLAN_ID', 'PAYPAL_ULTRA_PLAN_ID'];
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  process.env.PAYPAL_CLIENT_ID = 'client';
  process.env.PAYPAL_CLIENT_SECRET = 'secret';
  process.env.PAYPAL_PRO_PLAN_ID = 'P-pro';
  process.env.PAYPAL_ULTRA_PLAN_ID = 'P-ultra';
  return run().finally(() => {
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

function subscription(
  overrides: Partial<PayPalSubscription> & { id: string; plan_id: string },
): PayPalSubscription {
  return {
    custom_id: 'uid-1',
    status: 'ACTIVE',
    create_time: new Date().toISOString(),
    ...overrides,
  };
}

test('one-time PayPal activation grants the plan term and preserves it on refresh', async () => {
  await withPayPalEnv(async () => {
    const { db, docs } = fakeFirestore();
    const start = Date.now();
    const first = await applyPayPalSubscription(db, subscription({ id: 'I-PRO', plan_id: 'P-pro' }));
    assert.equal(first.plan, 'pro');
    assert.equal(first.status, 'active');
    const saved = docs.get('subscriptions/uid-1')!;
    assert.equal(saved.plan, 'pro');
    assert.equal(saved.tier, 'pro');
    assert.equal(saved.pro, true);
    assert.equal(saved.ultra, false);
    const expiry = Date.parse(String(saved.expiresAt));
    assert.ok(expiry > start + 27 * 86_400_000, 'Pro expiry should be about one month away');
    assert.ok(expiry < start + 32 * 86_400_000);

    const refreshed = await applyPayPalSubscription(
      db,
      subscription({ id: 'I-PRO', plan_id: 'P-pro', create_time: String(saved.created) }),
    );
    assert.equal(refreshed.plan, 'pro');
    assert.equal(docs.get('subscriptions/uid-1')!.expiresAt, saved.expiresAt);
  });
});

test('a pending or canceled new subscription cannot replace an active one', async () => {
  await withPayPalEnv(async () => {
    const { db, docs } = fakeFirestore();
    await applyPayPalSubscription(db, subscription({ id: 'I-PRO', plan_id: 'P-pro' }));
    const active = docs.get('subscriptions/uid-1')!;

    const pending = await applyPayPalSubscription(
      db,
      subscription({ id: 'I-ULTRA', plan_id: 'P-ultra', status: 'APPROVAL_PENDING' }),
    );
    assert.equal(pending.plan, 'pro');
    assert.equal(docs.get('subscriptions/uid-1')!.subscription, 'I-PRO');
    assert.equal(docs.get('subscriptions/uid-1')!.expiresAt, active.expiresAt);

    const upgraded = await applyPayPalSubscription(
      db,
      subscription({
        id: 'I-ULTRA',
        plan_id: 'P-ultra',
        create_time: new Date(Date.now() + 1000).toISOString(),
      }),
    );
    assert.equal(upgraded.plan, 'ultra');
    const upgradedSaved = docs.get('subscriptions/uid-1')!;
    assert.equal(upgradedSaved.plan, 'ultra');
    assert.equal(upgradedSaved.ultra, true);
    const expiry = Date.parse(String(upgradedSaved.expiresAt));
    assert.ok(expiry > Date.now() + 360 * 86_400_000, 'Ultra expiry should be about 12 months away');
    assert.ok(expiry < Date.now() + 370 * 86_400_000);
  });
});

test('an expired one-time access period resolves to Free', async () => {
  await withPayPalEnv(async () => {
    const { db, docs } = fakeFirestore();
    await applyPayPalSubscription(
      db,
      subscription({ id: 'I-PRO', plan_id: 'P-pro' }),
      'ACTIVE',
      '2020-01-01T00:00:00.000Z',
    );
    const saved = docs.get('subscriptions/uid-1')!;
    assert.equal(saved.plan, 'free');
    assert.equal(saved.pro, false);
    assert.equal(saved.status, 'expired');
  });
});

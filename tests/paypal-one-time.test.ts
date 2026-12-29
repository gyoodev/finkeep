import test from 'node:test';
import assert from 'node:assert/strict';
import type { Firestore } from 'firebase-admin/firestore';
import { applyPayPalOrderCapture, reserveCheckoutAttempt, settlePayPalOrder, type PayPalCapture, type PayPalOrderRecord } from '../src/lib/paypal';
import { resolveSubscriptionPlan } from '../src/lib/plans';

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
    collection: (name: string) => ({ doc: (id: string) => ref(name, id) }),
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

function order(overrides: Partial<PayPalOrderRecord> = {}): PayPalOrderRecord {
  return {
    uid: 'uid-1',
    plan: 'pro',
    interval: 'month',
    periodMonths: 1,
    amount: 1250,
    currency: 'usd',
    promoPercent: 15,
    status: 'created',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function capture(overrides: Partial<PayPalCapture> = {}): PayPalCapture {
  return {
    id: 'CAP-12345',
    status: 'COMPLETED',
    amount: { currency_code: 'USD', value: '12.50' },
    create_time: new Date().toISOString(),
    ...overrides,
  };
}

test('completed one-month capture grants Pro and writes the payment ledger', async () => {
  const { db, docs } = fakeFirestore();
  docs.set('paypalOrders/ORDER-1', order());
  const before = Date.now();
  const applied = await applyPayPalOrderCapture(db, 'ORDER-1', capture());
  const saved = docs.get('subscriptions/uid-1')!;
  assert.equal(applied.applied, true);
  assert.equal(saved.plan, 'pro');
  assert.equal(saved.tier, 'pro');
  assert.equal(saved.pro, true);
  assert.equal(saved.ultra, false);
  assert.equal(saved.interval, 'month');
  assert.equal(saved.periodMonths, 1);
  assert.ok(Date.parse(String(saved.expiresAt)) > before + 27 * 86_400_000);
  assert.equal(docs.get('payments/CAP-12345')?.source, 'capture');
  assert.equal(docs.get('payments/CAP-12345')?.amount, 1250);
  assert.equal(docs.get('paypalOrders/ORDER-1')?.status, 'applied');
  assert.ok(docs.get('paypalOrders/ORDER-1')?.processedAt);
});

test('completed yearly capture grants Ultra for twelve months', async () => {
  const { db, docs } = fakeFirestore();
  docs.set(
    'paypalOrders/ORDER-2',
    order({ plan: 'ultra', interval: 'year', periodMonths: 12, amount: 9900, promoPercent: null }),
  );
  const result = await applyPayPalOrderCapture(
    db,
    'ORDER-2',
    capture({ id: 'CAP-YEAR', amount: { currency_code: 'USD', value: '99.00' } }),
  );
  const saved = docs.get('subscriptions/uid-1')!;
  const days = (Date.parse(String(saved.expiresAt)) - Date.now()) / 86_400_000;
  assert.equal(result.plan, 'ultra');
  assert.equal(saved.periodMonths, 12);
  assert.equal(saved.ultra, true);
  assert.ok(days > 360 && days < 370);
});

test('duplicate return or webhook application does not extend access twice', async () => {
  const { db, docs } = fakeFirestore();
  docs.set('paypalOrders/ORDER-3', order());
  const first = await applyPayPalOrderCapture(db, 'ORDER-3', capture());
  const expiresAt = docs.get('subscriptions/uid-1')?.expiresAt;
  const retry = await applyPayPalOrderCapture(db, 'ORDER-3', capture());
  assert.equal(first.applied, true);
  assert.equal(retry.applied, false);
  assert.equal(docs.get('subscriptions/uid-1')?.expiresAt, expiresAt);
});

test('checkout quota permits five attempts per buyer in a minute', async () => {
  const { db } = fakeFirestore();
  for (let i = 0; i < 5; i++) await reserveCheckoutAttempt(db, 'uid-1', 'pro');
  await assert.rejects(reserveCheckoutAttempt(db, 'uid-1', 'pro'), /Too many/);
  await reserveCheckoutAttempt(db, 'uid-2', 'ultra');
});

test('settlement checks buyer, PayPal identity and price before capture; webhooks never initiate payment', async t => {
  const { db, docs } = fakeFirestore();
  const id = 'ORDER-TEST';
  docs.set(`paypalOrders/${id}`, order());
  const original = process.env;
  process.env = { ...original, PAYPAL_CLIENT_ID: 'test', PAYPAL_CLIENT_SECRET: 'test', PAYPAL_ENVIRONMENT: 'sandbox', PAYPAL_API_BASE: '' };
  t.after(() => { process.env = original; });
  let captures = 0;
  const unit = { custom_id: 'wrong', amount: { currency_code: 'USD', value: '12.50' } };
  const request = t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.endsWith('/token')) return Response.json({ access_token: 'mock' });
    if (url.endsWith('/capture')) captures++;
    return Response.json({
      id, intent: 'CAPTURE', status: captures ? 'COMPLETED' : 'APPROVED',
      purchase_units: [{ ...unit, payments: { captures: captures ? [capture()] : [] } }],
    });
  });
  const buyer = { uid: 'uid-1' };
  const webhook = { webhookCaptureId: 'CAP-12345' };
  await assert.rejects(settlePayPalOrder(db, id, { uid: 'other' }), /another account/);
  assert.equal(request.mock.callCount(), 0);
  await assert.rejects(settlePayPalOrder(db, id, buyer), /details/);
  unit.custom_id = buyer.uid;
  unit.amount.value = '12.501';
  await assert.rejects(settlePayPalOrder(db, id, buyer), /details/);
  unit.amount.value = '12.50';
  await assert.rejects(settlePayPalOrder(db, id, webhook), /unconfirmed/);
  docs.set('subscriptions/uid-1', { plan: 'ultra', status: 'active' });
  await assert.rejects(reserveCheckoutAttempt(db, buyer.uid, 'pro'), /Ultra is active/);
  await assert.rejects(settlePayPalOrder(db, id, buyer), /Ultra is active/);
  docs.delete('subscriptions/uid-1');
  assert.equal(captures, 0);
  assert.equal((await settlePayPalOrder(db, id, buyer)).applied, true);
  assert.equal((await settlePayPalOrder(db, id, webhook)).applied, false);
  assert.equal(captures, 1);
  docs.set('paypalOrders/SECOND', order());
  await assert.rejects(applyPayPalOrderCapture(db, 'SECOND', capture()), /already recorded/);
});

test('capture amount, currency, and status must match the pending order', async () => {
  const { db, docs } = fakeFirestore();
  docs.set('paypalOrders/ORDER-4', order());
  await assert.rejects(
    () => applyPayPalOrderCapture(db, 'ORDER-4', capture({ amount: { currency_code: 'USD', value: '12.49' } })),
    /Captured amount does not match the order/,
  );
  await assert.rejects(
    () => applyPayPalOrderCapture(db, 'ORDER-4', capture({ amount: { currency_code: 'EUR', value: '12.50' } })),
    /Captured amount does not match the order/,
  );
  await assert.rejects(
    () => applyPayPalOrderCapture(db, 'ORDER-4', capture({ status: 'PENDING' })),
    /capture is not completed/,
  );
});

test('an active purchase extends from current expiry, while an expired purchase starts now', async () => {
  const { db, docs } = fakeFirestore();
  docs.set('paypalOrders/ORDER-5', order({ uid: 'uid-2' }));
  const currentExpiry = new Date(Date.now() + 40 * 86_400_000).toISOString();
  docs.set('subscriptions/uid-2', {
    plan: 'pro',
    tier: 'pro',
    status: 'active',
    expiresAt: currentExpiry,
  });
  await applyPayPalOrderCapture(db, 'ORDER-5', capture({ id: 'CAP-EXTEND' }));
  const extended = docs.get('subscriptions/uid-2')!;
  assert.ok(Date.parse(String(extended.expiresAt)) > Date.parse(currentExpiry) + 27 * 86_400_000);

  docs.set('paypalOrders/ORDER-6', order({ uid: 'uid-3' }));
  docs.set('subscriptions/uid-3', {
    plan: 'ultra',
    tier: 'ultra',
    status: 'expired',
    expiresAt: '2020-01-01T00:00:00.000Z',
  });
  await applyPayPalOrderCapture(db, 'ORDER-6', capture({ id: 'CAP-REACTIVATE' }));
  const reactivated = docs.get('subscriptions/uid-3')!;
  assert.equal(reactivated.plan, 'pro');
  const days = (Date.parse(String(reactivated.expiresAt)) - Date.now()) / 86_400_000;
  assert.ok(days > 27 && days < 32);
  assert.equal(resolveSubscriptionPlan({ ...reactivated, expiresAt: '2020-01-01T00:00:00.000Z' }), 'free');
});

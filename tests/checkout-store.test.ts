import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { checkoutDiagnostic, checkoutStore } from '../src/lib/checkout-store';
import { applyPayPalOrderCapture, reserveCheckoutAttempt } from '../src/lib/paypal';

test('checkout uses authenticated HTTPS, retries quota conflicts and commits payment records together', async t => {
  const app = initializeApp({
    projectId: 'demo-test',
    credential: { getAccessToken: async () => ({ access_token: 'server-token', expires_in: 3600 }) },
  }, 'checkout-test');
  t.after(() => deleteApp(app));
  const db = checkoutStore(app);
  const root = 'projects/demo-test/databases/(default)/documents';
  const docs = new Map<string, { fields: object; updateTime: string }>();
  const commits: string[][] = [];
  let conflict = true;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer server-token');
    assert.ok(url.startsWith(`https://firestore.googleapis.com/v1/${root}`));
    if (init.method === 'GET') {
      const doc = docs.get(url.split('/v1/')[1]);
      return doc ? Response.json(doc) : Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 });
    }
    assert.ok(url.endsWith('/documents:commit'));
    const { writes } = JSON.parse(String(init.body));
    if (conflict) {
      conflict = false;
      docs.set(`${root}/quotas/checkout_buyer`, {
        fields: { attempts: { arrayValue: { values: [{ integerValue: String(Date.now()) }] } } },
        updateTime: '2026-01-01T00:00:00Z',
      });
      return Response.json({ error: { status: 'ALREADY_EXISTS' } }, { status: 409 });
    }
    const paths = [];
    for (const { update, currentDocument } of writes) {
      const existing = docs.get(update.name);
      assert.deepEqual(currentDocument, existing ? { updateTime: existing.updateTime } : { exists: false });
      paths.push(update.name.slice(root.length + 1));
      docs.set(update.name, { fields: update.fields, updateTime: new Date().toISOString() });
    }
    commits.push(paths);
    return Response.json({});
  });
  await reserveCheckoutAttempt(db, 'buyer', 'pro');
  const quota = await db.collection('quotas').doc('checkout_buyer').get();
  assert.equal((quota.data()?.attempts as number[]).length, 2);
  await db.collection('paypalOrders').doc('ORDER-123').create({
    uid: 'buyer', amount: 399, currency: 'usd', interval: 'month', periodMonths: 1,
    status: 'created', plan: 'pro', promoPercent: 20,
  });
  const capture = { id: 'CAP-123', amount: { value: '3.99', currency_code: 'USD' }, status: 'COMPLETED' };
  assert.equal((await applyPayPalOrderCapture(db, 'ORDER-123', capture)).applied, true);
  assert.equal((await applyPayPalOrderCapture(db, 'ORDER-123', capture)).applied, false);
  assert.deepEqual(commits, [
    ['quotas/checkout_buyer'], ['paypalOrders/ORDER-123'],
    ['subscriptions/buyer', 'payments/CAP-123', 'paypalOrders/ORDER-123'],
  ]);
  const subscription = (await db.collection('subscriptions').doc('buyer').get()).data();
  assert.equal(subscription?.amount, 399);
  assert.equal(subscription?.ultra, false);
  assert.equal(subscription?.plan, 'pro');
});

test('denied Firestore reads block checkout without writing', async t => {
  const app = initializeApp({
    projectId: 'demo-test',
    credential: { getAccessToken: async () => ({ access_token: 'server-token', expires_in: 3600 }) },
  }, 'checkout-denied');
  t.after(() => deleteApp(app));
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { status: 'PERMISSION_DENIED' } }, { status: 403 }));
  await assert.rejects(reserveCheckoutAttempt(checkoutStore(app), 'buyer', 'pro'), error =>
    checkoutDiagnostic(error).endsWith(':subscription:403:PERMISSION_DENIED'));
  assert.equal(request.mock.callCount(), 1);
});

test('checkout reports synchronous token failures without exposing credential details', async t => {
  const app = initializeApp({
    projectId: 'demo-test',
    credential: { getAccessToken() { throw new Error('private key: secret-example'); } },
  }, 'checkout-signing');
  t.after(() => deleteApp(app));
  await assert.rejects(reserveCheckoutAttempt(checkoutStore(app), 'buyer', 'ultra'), error => {
    assert.match(checkoutDiagnostic(error), /^(?:https-v2|[a-f0-9]{7}):oauth:401:INVALID_KEY$/);
    return true;
  });
});

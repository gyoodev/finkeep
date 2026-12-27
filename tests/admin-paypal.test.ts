import test from 'node:test';
import assert from 'node:assert/strict';
import { paypalConfig, refundPayPalPayment, PayPalError } from '../src/lib/paypal';

test('PayPal config reads sandbox/live settings without plan IDs', () => {
  const keys = [
    'PAYPAL_CLIENT_ID',
    'PAYPAL_CLIENT_SECRET',
    'PAYPAL_ENV',
    'PAYPAL_API_BASE',
    'PAYPAL_PRO_PLAN_ID',
    'PAYPAL_ULTRA_PLAN_ID',
  ] as const;
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.PAYPAL_CLIENT_ID = 'client';
    process.env.PAYPAL_CLIENT_SECRET = 'secret';
    delete process.env.PAYPAL_ENV;
    delete process.env.PAYPAL_API_BASE;
    delete process.env.PAYPAL_PRO_PLAN_ID;
    delete process.env.PAYPAL_ULTRA_PLAN_ID;
    assert.equal(paypalConfig()?.baseUrl, 'https://api-m.sandbox.paypal.com');
    process.env.PAYPAL_ENV = 'live';
    assert.equal(paypalConfig()?.baseUrl, 'https://api-m.paypal.com');
  } finally {
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('admin refund uses the Orders v2 capture endpoint and marks the ledger entry refunded', async () => {
  const keys = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_API_BASE'] as const;
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  let refundCall: { url: string; init?: RequestInit } | undefined;
  const payment: Record<string, unknown> = {
    provider: 'paypal',
    source: 'capture',
    amount: 1250,
    currency: 'usd',
    status: 'completed',
  };
  const update = async (fields: Record<string, unknown>) => Object.assign(payment, fields);
  const db = {
    collection: () => ({
      doc: () => ({
        get: async () => ({ data: () => ({ ...payment }), ref: { update } }),
      }),
    }),
  };
  try {
    process.env.PAYPAL_CLIENT_ID = 'admin-refund-client';
    process.env.PAYPAL_CLIENT_SECRET = 'secret';
    delete process.env.PAYPAL_API_BASE;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/v1/oauth2/token'))
        return Response.json({ access_token: 'token', expires_in: 3600 });
      refundCall = { url, init };
      return Response.json({ id: 'REFUND-1', status: 'COMPLETED' });
    }) as typeof fetch;
    await refundPayPalPayment(db as never, 'CAPTURE-123', 5);
    assert.equal(
      refundCall?.url,
      'https://api-m.sandbox.paypal.com/v2/payments/captures/CAPTURE-123/refund',
    );
    assert.deepEqual(JSON.parse(String(refundCall?.init?.body)), {
      amount: { value: '5.00', currency_code: 'USD' },
    });
    assert.equal(payment.status, 'refunded');
    assert.ok(typeof payment.refundedAt === 'string');
  } finally {
    globalThis.fetch = originalFetch;
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('refunds reject payments that are not in the PayPal capture ledger', async () => {
  const originalFetch = globalThis.fetch;
  const keys = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'] as const;
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.PAYPAL_CLIENT_ID = 'admin-refund-validation-client';
    process.env.PAYPAL_CLIENT_SECRET = 'secret';
    const db = {
      collection: () => ({
        doc: () => ({ get: async () => ({ data: () => ({ provider: 'stripe', source: 'capture' }) }) }),
      }),
    };
    await assert.rejects(
      () => refundPayPalPayment(db as never, 'PAYMENT-123'),
      (error: unknown) => error instanceof PayPalError && error.status === 409,
    );
    assert.equal(globalThis.fetch, originalFetch);
  } finally {
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

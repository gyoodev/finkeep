import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_CATALOG } from '../src/lib/plans';
import { loadPlanPricing } from '../src/lib/plan-config-server';
import { matchesPlanSeed, PLAN_SEEDS } from '../src/lib/plan-seed';
import {
  createPayPalOrder,
  paypalConfig,
  PayPalError,
  verifyPayPalWebhook,
} from '../src/lib/paypal';
import { checkoutOrigin, requestOrigin, siteOrigin } from '../src/lib/site-url';

const paypalKeys = [
  'PAYPAL_CLIENT_ID',
  'PAYPAL_CLIENT_SECRET',
  'PAYPAL_ENV',
  'PAYPAL_API_BASE',
  'PAYPAL_WEBHOOK_ID',
] as const;

async function withEnv(
  values: Partial<Record<(typeof paypalKeys)[number] | 'SITE_URL', string>>,
  run: () => void | Promise<void>,
) {
  const saved = new Map<string, string | undefined>();
  for (const key of [...paypalKeys, 'SITE_URL']) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(values)) process.env[key] = value;
  try {
    await run();
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('default plan seeds cover the catalog and match existing plan records', () => {
  assert.deepEqual(
    PLAN_SEEDS.map((seed) => seed.tier),
    ['free', 'pro', 'ultra'],
  );
  for (const seed of PLAN_SEEDS) {
    const plan = PLAN_CATALOG[seed.tier];
    assert.equal(seed.name, plan.name);
    assert.equal(seed.price, plan.price);
    assert.equal(seed.priceMonthly, plan.priceMonthly);
    assert.equal(seed.priceYearly, plan.priceYearly);
    assert.equal(seed.interval, plan.interval);
    assert.equal(seed.promoEnabled, Boolean(plan.promoEnabled));
    assert.equal(seed.promoPercent, plan.promoPercent);
    assert.deepEqual(seed.features, plan.features);
    assert.equal(seed.isPopular, plan.isPopular);
  }
  assert.equal(matchesPlanSeed({ name: 'Pro' }, PLAN_SEEDS[1]), true);
  assert.equal(matchesPlanSeed({ tier: 'ultra' }, PLAN_SEEDS[2]), true);
  assert.equal(matchesPlanSeed({ name: 'Starter' }, PLAN_SEEDS[0]), false);
  assert.equal(matchesPlanSeed(null, PLAN_SEEDS[0]), false);
});

test('server plan pricing reads saved periods, dual prices and promotions', async () => {
  const db = {
    collection: () => ({
      get: async () => ({
        docs: [
          {
            id: 'pro-doc',
            data: () => ({
              tier: 'pro',
              price: 10,
              priceMonthly: 10,
              priceYearly: 99,
              interval: 'year',
              promoEnabled: true,
              promoPercent: 15,
            }),
          },
        ],
      }),
    }),
  };
  const pricing = await loadPlanPricing(db as never, 'pro');
  assert.equal(pricing.interval, 'year');
  assert.equal(pricing.listPrice, 99);
  assert.equal(pricing.finalPrice, 84.15);
  assert.equal(pricing.promoEnabled, true);
  assert.equal(pricing.promoPercent, 15);

  const fallback = await loadPlanPricing(
    {
      collection: () => ({
        get: async () => ({ docs: [] }),
      }),
    } as never,
    'ultra',
  );
  assert.equal(fallback.interval, PLAN_CATALOG.ultra.interval);
  assert.equal(fallback.finalPrice, PLAN_CATALOG.ultra.priceYearly);
});

test('checkout reads public Firestore prices without an Admin SDK query', async (t) => {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  delete process.env.FIRESTORE_EMULATOR_HOST;
  t.after(() => {
    if (emulator !== undefined) process.env.FIRESTORE_EMULATOR_HOST = emulator;
  });
  const db = { collection: () => { throw new Error('SDK unavailable'); } };
  const request = t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    assert.equal(url.origin, 'https://firestore.googleapis.com');
    assert.equal(url.pathname, '/v1/projects/demo/databases/(default)/documents/plans');
    assert.equal(init.cache, 'no-store');
    return Response.json({
      documents: ['pro', 'ultra'].map((tier, i) => ({
        name: `plans/${tier}`,
        fields: {
          tier: { stringValue: tier },
          interval: { stringValue: 'month' },
          priceMonthly: { doubleValue: i ? 9.99 : 4.99 },
          promoEnabled: { booleanValue: true },
          promoPercent: { integerValue: i ? '25' : '20' },
        },
      })),
    });
  });
  assert.equal((await loadPlanPricing(db as never, 'pro', 'demo')).finalPrice, 3.99);
  assert.equal((await loadPlanPricing(db as never, 'ultra', 'demo')).finalPrice, 7.49);
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(loadPlanPricing(db as never, 'pro', 'demo'), /HTTP 503/);
});

test('checkout reads only plans and never substitutes catalog prices on Firestore failure', async () => {
  const db = {
    collection(name: string) {
      assert.equal(name, 'plans');
      return { get: async () => { throw new Error('Firestore unavailable'); } };
    },
  };
  await assert.rejects(loadPlanPricing(db as never, 'pro'), /Firestore unavailable/);
});

test('PayPal config needs credentials but no subscription plan IDs', async () => {
  await withEnv({}, () => assert.equal(paypalConfig(), null));
  await withEnv(
    {
      PAYPAL_CLIENT_ID: 'client',
      PAYPAL_CLIENT_SECRET: 'secret',
      PAYPAL_WEBHOOK_ID: 'WH-1',
    },
    () => {
      const sandbox = paypalConfig();
      assert.equal(sandbox?.baseUrl, 'https://api-m.sandbox.paypal.com');
      assert.equal(sandbox?.webhookId, 'WH-1');
      assert.equal('planIds' in (sandbox || {}), false);
    },
  );
  await withEnv(
    { PAYPAL_CLIENT_ID: 'client', PAYPAL_CLIENT_SECRET: 'secret', PAYPAL_ENV: 'live' },
    () => assert.equal(paypalConfig()?.baseUrl, 'https://api-m.paypal.com'),
  );
  await withEnv(
    {
      PAYPAL_CLIENT_ID: 'client',
      PAYPAL_CLIENT_SECRET: 'secret',
      PAYPAL_API_BASE: 'http://insecure.example',
    },
    () => {
      assert.throws(
        () => paypalConfig(),
        (error: unknown) => error instanceof PayPalError && error.status === 503,
      );
    },
  );
});

test('PayPal webhook verification requires configured id and signature headers', async () => {
  const config = {
    baseUrl: 'https://api-m.sandbox.paypal.com',
    clientId: 'client',
    clientSecret: 'secret',
    webhookId: 'WH-1',
  };
  assert.equal(
    await verifyPayPalWebhook(config, new Headers(), { event_type: 'PAYMENT.CAPTURE.COMPLETED' }),
    false,
  );
  await assert.rejects(
    () => verifyPayPalWebhook({ ...config, webhookId: undefined }, new Headers(), {}),
    (error: unknown) => error instanceof PayPalError && error.status === 503,
  );
});

test('Orders v2 checkout uses the saved interval, discounted amount, and USD', async () => {
  const original = globalThis.fetch;
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    if (url.endsWith('/v1/oauth2/token'))
      return Response.json({ access_token: 'token', expires_in: 3600 });
    if (url.endsWith('/v2/checkout/orders'))
      return Response.json(
        {
          id: 'ORDER-ABC123',
          status: 'CREATED',
          links: [{ rel: 'payer-action', href: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-ABC123' }],
        },
        { status: 201 },
      );
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  try {
    await withEnv(
      {
        PAYPAL_CLIENT_ID: 'orders-checkout-client',
        PAYPAL_CLIENT_SECRET: 'secret',
      },
      async () => {
        const result = await createPayPalOrder({
          plan: 'pro',
          interval: 'year',
          months: 12,
          amount: 84.15,
          uid: 'uid-1',
          returnUrl: 'https://finkeep.app/api/paypal/return',
          cancelUrl: 'https://finkeep.app/dashboard/pricing?checkout=cancelled',
        });
        assert.deepEqual(result, {
          id: 'ORDER-ABC123',
          url: 'https://www.sandbox.paypal.com/checkoutnow?token=ORDER-ABC123',
        });
        const create = calls.find((call) => call.url.endsWith('/v2/checkout/orders'));
        assert.equal(create?.init?.method, 'POST');
        const body = JSON.parse(String(create?.init?.body)) as {
          intent: string;
          purchase_units: Array<{
            custom_id: string;
            description: string;
            amount: { currency_code: string; value: string };
          }>;
          payment_source: { paypal: { experience_context: { return_url: string; cancel_url: string } } };
        };
        assert.equal(body.intent, 'CAPTURE');
        assert.equal(body.purchase_units[0].custom_id, 'uid-1');
        assert.match(body.purchase_units[0].description, /12 months access/);
        assert.deepEqual(body.purchase_units[0].amount, { currency_code: 'USD', value: '84.15' });
        const context = body.payment_source.paypal.experience_context;
        assert.equal(context.return_url, 'https://finkeep.app/api/paypal/return');
        assert.equal(
          context.cancel_url,
          'https://finkeep.app/dashboard/pricing?checkout=cancelled',
        );
        const headers = create?.init?.headers as Record<string, string>;
        assert.match(headers['PayPal-Request-Id'], /^[0-9a-f-]{36}$/);
        assert.equal(headers.Prefer, 'return=representation');
      },
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('site origin accepts HTTPS and localhost development origins', async () => {
  await withEnv({}, () => assert.equal(siteOrigin(), null));
  await withEnv({ SITE_URL: 'https://finkeep.app/' }, () =>
    assert.equal(siteOrigin(), 'https://finkeep.app'),
  );
  await withEnv({ SITE_URL: 'http://localhost:9002' }, () =>
    assert.equal(siteOrigin(), 'http://localhost:9002'),
  );
  await withEnv({ SITE_URL: 'http://example.com' }, () => assert.equal(siteOrigin(), null));
  await withEnv({ SITE_URL: 'not a url' }, () => assert.equal(siteOrigin(), null));
});

test('checkout origin falls back to the request origin when SITE_URL is unset', async () => {
  const local = new Request('http://localhost:9002/api/billing', { method: 'POST' });
  await withEnv({}, () => {
    assert.equal(requestOrigin(local), 'http://localhost:9002');
    assert.equal(checkoutOrigin(local), 'http://localhost:9002');
  });
  const proxied = new Request('http://internal:3000/api/billing', {
    headers: {
      'x-forwarded-host': 'finkeep.app',
      'x-forwarded-proto': 'https',
    },
  });
  await withEnv({}, () => {
    assert.equal(requestOrigin(proxied), 'https://finkeep.app');
  });
  const insecure = new Request('http://example.com/api/billing');
  await withEnv({}, () => assert.equal(requestOrigin(insecure), null));
  await withEnv({ SITE_URL: 'https://finkeep.app' }, () => {
    assert.equal(checkoutOrigin(local), 'https://finkeep.app');
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_CATALOG } from '../src/lib/plans';
import { loadPlanPricing } from '../src/lib/plan-config-server';
import { matchesPlanSeed, PLAN_SEEDS } from '../src/lib/plan-seed';
import {
  createPayPalSubscription,
  normalizePayPalStatus,
  paypalConfig,
  paypalManagementUrl,
  PayPalError,
  verifyPayPalWebhook,
} from '../src/lib/paypal';
import { siteOrigin } from '../src/lib/site-url';

const paypalKeys = [
  'PAYPAL_CLIENT_ID',
  'PAYPAL_CLIENT_SECRET',
  'PAYPAL_ENV',
  'PAYPAL_API_BASE',
  'PAYPAL_WEBHOOK_ID',
  'PAYPAL_PRO_PLAN_ID',
  'PAYPAL_ULTRA_PLAN_ID',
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

test('PayPal statuses normalize to billing states', () => {
  assert.equal(normalizePayPalStatus('ACTIVE'), 'active');
  assert.equal(normalizePayPalStatus('TRIALING'), 'active');
  assert.equal(normalizePayPalStatus('APPROVAL_PENDING'), 'pending');
  assert.equal(normalizePayPalStatus('APPROVED'), 'pending');
  assert.equal(normalizePayPalStatus('SUSPENDED'), 'suspended');
  assert.equal(normalizePayPalStatus('CANCELLED'), 'canceled');
  assert.equal(normalizePayPalStatus('EXPIRED'), 'expired');
  assert.equal(normalizePayPalStatus(undefined), 'unknown');
});

test('PayPal config reads sandbox/live settings and rejects insecure API bases', async () => {
  await withEnv({}, () => assert.equal(paypalConfig(), null));
  await withEnv(
    {
      PAYPAL_CLIENT_ID: 'client',
      PAYPAL_CLIENT_SECRET: 'secret',
      PAYPAL_PRO_PLAN_ID: 'P-pro',
      PAYPAL_ULTRA_PLAN_ID: 'P-ultra',
      PAYPAL_WEBHOOK_ID: 'WH-1',
    },
    () => {
      const sandbox = paypalConfig();
      assert.equal(sandbox?.baseUrl, 'https://api-m.sandbox.paypal.com');
      assert.deepEqual(sandbox?.planIds, { pro: 'P-pro', ultra: 'P-ultra' });
      assert.equal(sandbox?.webhookId, 'WH-1');
      assert.match(paypalManagementUrl(), /sandbox/);
    },
  );
  await withEnv(
    {
      PAYPAL_CLIENT_ID: 'client',
      PAYPAL_CLIENT_SECRET: 'secret',
      PAYPAL_ENV: 'live',
    },
    () => {
      assert.equal(paypalConfig()?.baseUrl, 'https://api-m.paypal.com');
      assert.equal(paypalManagementUrl(), 'https://www.paypal.com/myaccount/autopay/');
    },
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
    planIds: {},
  };
  assert.equal(
    await verifyPayPalWebhook(config, new Headers(), { event_type: 'PAYMENT.SALE.COMPLETED' }),
    false,
  );
  await assert.rejects(
    () => verifyPayPalWebhook({ ...config, webhookId: undefined }, new Headers(), {}),
    (error: unknown) => error instanceof PayPalError && error.status === 503,
  );
});

test('PayPal checkout creates a subscription with approval redirects', async () => {
  const original = globalThis.fetch;
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    if (url.endsWith('/v1/oauth2/token'))
      return Response.json({ access_token: 'token', expires_in: 3600 });
    if (url.endsWith('/v1/billing/subscriptions'))
      return Response.json(
        {
          id: 'I-ABC123',
          status: 'APPROVAL_PENDING',
          links: [
            {
              rel: 'approve',
              href: 'https://www.sandbox.paypal.com/webapps/billing/subscriptions?ba_token=BA-1',
            },
          ],
        },
        { status: 201 },
      );
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  try {
    await withEnv(
      {
        PAYPAL_CLIENT_ID: 'checkout-client',
        PAYPAL_CLIENT_SECRET: 'secret',
        PAYPAL_PRO_PLAN_ID: 'P-pro',
      },
      async () => {
        const result = await createPayPalSubscription({
          plan: 'pro',
          uid: 'uid-1',
          email: 'user@example.com',
          returnUrl: 'https://finkeep.app/api/paypal/return',
          cancelUrl: 'https://finkeep.app/dashboard/pricing?checkout=cancelled',
        });
        assert.deepEqual(result, {
          id: 'I-ABC123',
          url: 'https://www.sandbox.paypal.com/webapps/billing/subscriptions?ba_token=BA-1',
        });
        const create = calls.find((call) => call.url.endsWith('/v1/billing/subscriptions'));
        assert.equal(create?.init?.method, 'POST');
        const body = JSON.parse(String(create?.init?.body)) as {
          plan_id: string;
          custom_id: string;
          subscriber: { email_address: string };
          application_context: { return_url: string; cancel_url: string };
        };
        assert.equal(body.plan_id, 'P-pro');
        assert.equal(body.custom_id, 'uid-1');
        assert.equal(body.subscriber.email_address, 'user@example.com');
        assert.equal(body.application_context.return_url, 'https://finkeep.app/api/paypal/return');
        assert.equal(
          body.application_context.cancel_url,
          'https://finkeep.app/dashboard/pricing?checkout=cancelled',
        );
        const headers = create?.init?.headers as Record<string, string>;
        assert.match(headers['PayPal-Request-Id'], /^[0-9a-f]{64}$/);

        await assert.rejects(
          () =>
            createPayPalSubscription({
              plan: 'ultra',
              uid: 'uid-1',
              returnUrl: 'https://finkeep.app/api/paypal/return',
              cancelUrl: 'https://finkeep.app/dashboard/pricing?checkout=cancelled',
            }),
          (error: unknown) =>
            error instanceof PayPalError &&
            error.status === 503 &&
            /Ultra PayPal checkout is not configured/.test(error.message),
        );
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

import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { CheckoutStore } from './checkout-store';
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  PLAN_CATALOG,
  addPlanMonths,
  normalizeBillingInterval,
  normalizePlan,
  normalizePromoPercent,
  resolveSubscriptionPlan,
  type BillingInterval,
  type PlanTier,
} from '@/lib/plans';

type PaidTier = Exclude<PlanTier, 'free'>;

export type PayPalAmount = { currency_code?: string; value?: string };

export type PayPalCapture = {
  id: string;
  status?: string;
  amount?: PayPalAmount;
  create_time?: string;
  final_capture?: boolean;
  supplementary_data?: { related_ids?: { order_id?: string } };
};

export type PayPalOrder = {
  id: string;
  status?: string;
  intent?: string;
  create_time?: string;
  payer?: { email_address?: string; payer_id?: string };
  purchase_units?: Array<{
    custom_id?: string;
    amount?: PayPalAmount;
    payments?: { captures?: PayPalCapture[] };
  }>;
};

export type PayPalEvent = {
  id?: string;
  event_type?: string;
  resource?: Record<string, unknown>;
};

export type PayPalConfig = {
  environment: 'sandbox' | 'live';
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  webhookId?: string;
};

export type PayPalOrderRecord = {
  uid: string;
  plan: PaidTier;
  interval: BillingInterval;
  periodMonths: number;
  amount: number;
  currency: string;
  promoPercent: number | null;
  status: 'created' | 'applied';
  createdAt: string;
  captureId?: string;
  processedAt?: string;
};

export class PayPalError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = 'PayPalError';
  }
}

export function paypalConfig(): PayPalConfig | null {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() || process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const environment = (process.env.PAYPAL_ENVIRONMENT || process.env.PAYPAL_ENV || 'sandbox').trim().toLowerCase();
  if (environment !== 'live' && environment !== 'sandbox')
    throw new PayPalError('Invalid PayPal environment.', 503);
  const baseUrl = (
    process.env.PAYPAL_API_BASE?.trim() ||
    (environment === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com')
  ).replace(/\/+$/, '');
  if (!/^https:\/\//i.test(baseUrl))
    throw new PayPalError('PAYPAL_API_BASE must be an HTTPS URL.', 503);
  return {
    environment,
    baseUrl,
    clientId,
    clientSecret,
    webhookId: process.env.PAYPAL_WEBHOOK_ID?.trim() || undefined,
  };
}

let tokenCache: { key: string; token: string; expiresAt: number } | null = null;

async function accessToken(config: PayPalConfig, refresh = false) {
  const key = `${config.baseUrl}|${config.clientId}`;
  if (!refresh && tokenCache?.key === key && tokenCache.expiresAt > Date.now() + 60_000)
    return tokenCache.token;
  const response = await fetch(`${config.baseUrl}/v1/oauth2/token`, {
    signal: AbortSignal.timeout(8000),
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;
  if (!response.ok || !data?.access_token) {
    console.error('PayPal OAuth failed:', response.status);
    throw new PayPalError(
      'PayPal is not configured correctly on the server. Check the PayPal credentials.',
      503,
    );
  }
  tokenCache = {
    key,
    token: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 300) * 1000,
  };
  return tokenCache.token;
}

async function paypalRequest<T>(
  config: PayPalConfig,
  path: string,
  init: { method?: string; body?: string; headers?: Record<string, string> } = {},
  idempotencyKey?: string,
) {
  const token = await accessToken(config);
  const response = await fetch(`${config.baseUrl}${path}`, {
    signal: AbortSignal.timeout(12000),
    method: init.method || 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'PayPal-Request-Id': idempotencyKey } : {}),
      ...init.headers,
    },
    body: init.body,
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error(
      `PayPal ${init.method || 'GET'} ${path} failed:`,
      response.status,
      detail.slice(0, 500),
    );
    throw new PayPalError(
      'PayPal could not complete the request. Please try again.',
      502,
      response.status,
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function testPayPalConnection() {
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal credentials are missing.', 503);
  await accessToken(config, true);
  return config.environment;
}

function assertOrderId(orderId: string) {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(orderId))
    throw new PayPalError('Invalid PayPal order.', 400);
}

function assertPaymentId(paymentId: string) {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(paymentId))
    throw new PayPalError('Invalid PayPal payment.', 400);
}

function epochSeconds(value?: string) {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : Math.floor(Date.now() / 1000);
}

function validExpiry(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

function currencyDecimals(code: string) {
  const upper = code.toUpperCase();
  if (['ISK', 'UGX'].includes(upper)) return 2;
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency: upper }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

function periodMonths(interval: BillingInterval, months?: unknown) {
  const numeric = Number(months);
  if (numeric === 12 || numeric === 1) return numeric;
  return interval === 'year' ? 12 : 1;
}

/** Create a standard PayPal Checkout order for a one-time plan purchase. */
export async function createPayPalOrder(input: {
  plan: PaidTier;
  months: number;
  cents: number;
  uid: string;
}) {
  const config = paypalConfig();
  if (!config) {
    console.error(
      'PayPal checkout is disabled: set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server.',
    );
    throw new PayPalError('PayPal checkout is not configured on the server.', 503);
  }
  if (!Number.isSafeInteger(input.cents) || input.cents <= 0)
    throw new PayPalError('This plan does not have a valid checkout price.', 400);
  const value = (input.cents / 100).toFixed(2);
  const months = input.months === 12 ? 12 : 1;
  const period = months === 12 ? '12 months' : '1 month';
  const payload = {
    intent: 'CAPTURE',
    purchase_units: [
      {
        reference_id: `${input.plan}-${months}m`,
        description: `FinKeep ${PLAN_CATALOG[input.plan].name} · ${period} access`,
        custom_id: input.uid,
        amount: { currency_code: 'USD', value },
      },
    ],
    application_context: { brand_name: 'FinKeep', shipping_preference: 'NO_SHIPPING' },
  };
  const order = await paypalRequest<PayPalOrder>(
    config,
    '/v2/checkout/orders',
    { method: 'POST', body: JSON.stringify(payload), headers: { Prefer: 'return=representation' } },
    randomUUID(),
  );
  if (!order.id) throw new PayPalError('PayPal did not return an order ID.', 502);
  assertOrderId(order.id);
  return { id: order.id };
}

export async function getPayPalOrder(orderId: string) {
  assertOrderId(orderId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  return paypalRequest<PayPalOrder>(
    config,
    `/v2/checkout/orders/${encodeURIComponent(orderId)}`,
  );
}

export async function capturePayPalOrder(orderId: string) {
  assertOrderId(orderId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  const idempotencyKey = createHash('sha256').update(`capture:${orderId}`).digest('hex');
  return paypalRequest<PayPalOrder>(
    config,
    `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    { method: 'POST', body: '{}', headers: { Prefer: 'return=representation' } },
    idempotencyKey,
  );
}

/** Return the first completed capture on a PayPal order, or the first capture present. */
export function extractPayPalCapture(order: PayPalOrder): PayPalCapture | null {
  for (const unit of order.purchase_units || []) {
    const captures = unit.payments?.captures || [];
    const capture = captures.find((item) => item.status === 'COMPLETED') ?? captures[0];
    if (capture?.id) return capture;
  }
  return null;
}

function objectRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

/** Extract a completed capture and its PayPal order id from a webhook resource. */
export function paypalCaptureFromResource(resource: Record<string, unknown>) {
  if (typeof resource.id !== 'string' || !resource.id) return null;
  const supplementary = objectRecord(resource.supplementary_data);
  const related = objectRecord(supplementary?.related_ids);
  const orderId = typeof related?.order_id === 'string' ? related.order_id : '';
  if (!orderId) return null;
  return { orderId, captureId: resource.id };
}

function readAmount(amount?: PayPalAmount) {
  if (!amount?.currency_code || !amount.value || !/^\d+(\.\d{1,2})?$/.test(amount.value)) return null;
  const [whole, fraction = ''] = amount.value.split('.');
  const minor = Number(whole + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? { minor, currency: amount.currency_code.toLowerCase() } : null;
}

async function checkPurchaseTier(db: CheckoutStore, uid: string, plan: PaidTier) {
  if (plan !== 'pro') return;
  const current = await db.collection('subscriptions').doc(uid).get();
  if (resolveSubscriptionPlan(current.data()) === 'ultra')
    throw new PayPalError('Pro is unavailable while Ultra is active.', 409);
}

export async function reserveCheckoutAttempt(db: CheckoutStore, uid: string, plan: PaidTier) {
  await checkPurchaseTier(db, uid, plan);
  const ref = db.collection('quotas').doc(`checkout_${uid}`);
  const now = Date.now();
  await db.runTransaction(async tx => {
    const attempts = (await tx.get(ref)).data()?.attempts ?? [];
    if (!Array.isArray(attempts)) throw new Error('Invalid checkout quota.');
    const recent = attempts.filter(time => time > now - 60_000);
    if (recent.length >= 5) throw new PayPalError('Too many checkout attempts. Try again in a minute.', 429);
    tx.set(ref, { attempts: [...recent, now] });
  });
}

type Settlement = { uid: string } | { webhookCaptureId: string };

/** Only the authenticated buyer can initiate a charge. Webhooks reconcile completed orders. */
export async function settlePayPalOrder(db: CheckoutStore, orderId: string, source: Settlement) {
  assertOrderId(orderId);
  const saved = (await db.collection('paypalOrders').doc(orderId).get()).data() as PayPalOrderRecord | undefined;
  if (!saved?.uid) throw new PayPalError('Checkout not found.', 404);
  if ('uid' in source && source.uid !== saved.uid) throw new PayPalError('Checkout belongs to another account.', 403);
  if (saved.status === 'applied') {
    if ('webhookCaptureId' in source && source.webhookCaptureId !== saved.captureId)
      throw new PayPalError('Capture does not match the recorded payment.', 409);
    return { applied: false };
  }
  if (saved.status !== 'created') throw new PayPalError('Invalid checkout state.', 409);
  const verify = (order: PayPalOrder) => {
    const unit = order.purchase_units?.[0];
    const amount = readAmount(unit?.amount);
    if (order.id !== orderId || order.intent !== 'CAPTURE' || order.purchase_units?.length !== 1 ||
        unit?.custom_id !== saved.uid || !amount || amount.minor !== saved.amount ||
        amount.currency !== 'usd' || amount.currency !== saved.currency)
      throw new PayPalError('PayPal order details do not match checkout.', 409);
  };
  let order = await getPayPalOrder(orderId);
  verify(order);
  if (order.status === 'APPROVED' && 'uid' in source) {
    await checkPurchaseTier(db, saved.uid, saved.plan);
    try {
      order = await capturePayPalOrder(orderId);
    } catch (error) {
      // Another callback may already have captured the order. Never retry a charge here.
      order = await getPayPalOrder(orderId);
      if (order.status !== 'COMPLETED') throw error;
    }
    if (!order.intent || !order.purchase_units?.[0]?.amount || !order.purchase_units[0].custom_id || !extractPayPalCapture(order))
      order = await getPayPalOrder(orderId);
    verify(order);
  }
  const capture = extractPayPalCapture(order);
  if (order.status !== 'COMPLETED' || capture?.status !== 'COMPLETED' || !capture.id)
    throw new PayPalError('Payment is unconfirmed. Check your PayPal activity before retrying.', 409);
  if ('webhookCaptureId' in source && source.webhookCaptureId !== capture.id)
    throw new PayPalError('Webhook capture does not match the order.', 409);
  return applyPayPalOrderCapture(db, orderId, capture, order.payer);
}

/**
 * Apply a completed PayPal standard-checkout capture to the account's
 * subscription record. Idempotent: a repeated callback/webhook for the same
 * order returns the stored result without extending access again.
 */
export async function applyPayPalOrderCapture(
  db: CheckoutStore,
  orderId: string,
  capture: PayPalCapture,
  payer?: PayPalOrder['payer'],
) {
  assertOrderId(orderId);
  if (!capture.id) throw new PayPalError('PayPal capture is missing its id.', 400);
  assertPaymentId(capture.id);
  if (String(capture.status || '').toUpperCase() !== 'COMPLETED')
    throw new PayPalError('PayPal capture is not completed.', 400);
  const captured = readAmount(capture.amount);
  if (!captured) throw new PayPalError('PayPal capture is missing its amount.', 400);

  const orderRef = db.collection('paypalOrders').doc(orderId);
  let result: {
    uid: string;
    plan: PlanTier;
    status: string;
    expiresAt: string | null;
    applied: boolean;
  } = { uid: '', plan: 'free', status: 'unknown', expiresAt: null, applied: false };

  await db.runTransaction(async (tx) => {
    const order = (await tx.get(orderRef)).data() as Partial<PayPalOrderRecord> | undefined;
    const uid = typeof order?.uid === 'string' ? order.uid.trim() : '';
    if (!order || !uid) throw new PayPalError('PayPal order was not found.', 404);
    const plan = normalizePlan(String(order.plan || ''));
    if (plan === 'free') throw new PayPalError('PayPal order has no paid plan.', 400);
    const interval = normalizeBillingInterval(order.interval, 'month');
    const months = periodMonths(interval, order.periodMonths);
    const expectedMinor = Number(order.amount);
    const expectedCurrency = String(order.currency || '').toLowerCase();
    if (!Number.isFinite(expectedMinor) || expectedMinor <= 0)
      throw new PayPalError('PayPal order has no valid amount.', 400);
    if (captured.minor !== expectedMinor || captured.currency !== expectedCurrency)
      throw new PayPalError('Captured amount does not match the order.', 409);
    if (order.captureId && order.captureId !== capture.id)
      throw new PayPalError('This order was already captured by a different payment.', 409);

    const subscriptionRef = db.collection('subscriptions').doc(uid);
    const previous = (await tx.get(subscriptionRef)).data();
    if (order.status === 'applied') {
      const previousPlan = normalizePlan(previous?.plan ?? previous?.tier);
      result = {
        uid,
        plan: previousPlan === 'free' ? plan : previousPlan,
        status: String(previous?.status || 'active'),
        expiresAt: validExpiry(previous?.expiresAt) ?? null,
        applied: false,
      };
      return;
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const previousExpiry = validExpiry(previous?.expiresAt);
    const previousExpiryMs = previousExpiry ? Date.parse(previousExpiry) : NaN;
    const previousActive =
      !!previous &&
      ACTIVE_SUBSCRIPTION_STATUSES.includes(String(previous.status)) &&
      Number.isFinite(previousExpiryMs) &&
      previousExpiryMs > now.getTime();
    const base = previousActive ? new Date(previousExpiryMs) : now;
    const expiresAt = addPlanMonths(base, months).toISOString();

    const paymentRef = db.collection('payments').doc(capture.id);
    const previousPayment = (await tx.get(paymentRef)).data();
    if (previousPayment) throw new PayPalError('Capture already recorded.', 409);
    const created = epochSeconds(capture.create_time);
    const customer = payer?.payer_id || payer?.email_address || uid;

    tx.set(subscriptionRef, {
      uid,
      created,
      provider: 'paypal',
      customer,
      status: 'active',
      plan,
      tier: plan,
      pro: true,
      ultra: plan === 'ultra',
      billingModel: 'one-time',
      interval,
      periodMonths: months,
      startedAt: nowIso,
      expiresAt,
      orderId,
      captureId: capture.id,
      amount: expectedMinor,
      currency: expectedCurrency,
      promoPercent: order.promoPercent ? normalizePromoPercent(order.promoPercent) : null,
    });
    tx.set(paymentRef, {
      provider: 'paypal',
      source: 'capture',
      status: 'completed',
      customer: uid,
      orderId,
      plan,
      interval,
      periodMonths: months,
      created,
      amount: expectedMinor,
      currency: expectedCurrency,
    });
    tx.set(orderRef, {
      ...order,
      status: 'applied',
      captureId: capture.id,
      processedAt: nowIso,
    });
    result = { uid, plan, status: 'active', expiresAt, applied: true };
  });

  return result;
}

export async function verifyPayPalWebhook(
  config: PayPalConfig,
  headers: Headers,
  event: PayPalEvent,
) {
  if (!config.webhookId) throw new PayPalError('PayPal webhook is not configured.', 503);
  const signatureHeaders = [
    'paypal-auth-algo',
    'paypal-cert-url',
    'paypal-transmission-id',
    'paypal-transmission-sig',
    'paypal-transmission-time',
  ];
  if (!signatureHeaders.every((header) => !!headers.get(header))) return false;
  const result = await paypalRequest<{ verification_status?: string }>(
    config,
    '/v1/notifications/verify-webhook-signature',
    {
      method: 'POST',
      body: JSON.stringify({
        auth_algo: headers.get('paypal-auth-algo'),
        cert_url: headers.get('paypal-cert-url'),
        transmission_id: headers.get('paypal-transmission-id'),
        transmission_sig: headers.get('paypal-transmission-sig'),
        transmission_time: headers.get('paypal-transmission-time'),
        webhook_id: config.webhookId,
        webhook_event: event,
      }),
    },
  );
  return result.verification_status === 'SUCCESS';
}

function actionKey(paymentId: string, action: string) {
  return createHash('sha256')
    .update(`${paymentId}:${action}:${Math.floor(Date.now() / 1800000)}`)
    .digest('hex');
}

/** Refund a recorded PayPal payment (one-time order capture or legacy sale). */
export async function refundPayPalPayment(db: Firestore, paymentId: string, amount?: number) {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(paymentId))
    throw new PayPalError('Invalid PayPal payment.', 400);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  const doc = await db.collection('payments').doc(paymentId).get();
  const data = doc.data();
  if (!data) throw new PayPalError('Payment not found.', 404);
  if (data.status === 'refunded') throw new PayPalError('This payment was already refunded.', 409);
  if (data.provider && data.provider !== 'paypal')
    throw new PayPalError('This payment was not made through PayPal.', 409);
  if (data.source !== 'sale' && data.source !== 'capture')
    throw new PayPalError('This payment cannot be refunded automatically. Refund it in PayPal.', 409);
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0))
    throw new PayPalError('Enter a positive refund amount.', 400);
  const currency = String(data.currency || 'usd').toUpperCase();
  const recorded = Number(data.amount);
  const maxMajor = Number.isFinite(recorded) ? recorded / 10 ** currencyDecimals(currency) : 0;
  if (amount !== undefined && maxMajor > 0 && amount > maxMajor + 0.0001)
    throw new PayPalError('Refund cannot exceed the payment amount.', 400);
  const body = amount
    ? JSON.stringify({ amount: { value: amount.toFixed(2), currency_code: currency } })
    : '{}';
  const path =
    data.source === 'capture'
      ? `/v2/payments/captures/${encodeURIComponent(paymentId)}/refund`
      : `/v1/payments/sale/${encodeURIComponent(paymentId)}/refund`;
  await paypalRequest<unknown>(
    config,
    path,
    { method: 'POST', body },
    actionKey(paymentId, amount ? `refund-${amount}-${currency}` : 'refund'),
  );
  await doc.ref.update({ status: 'refunded', refundedAt: new Date().toISOString() });
}

import { createHash } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  PLAN_CATALOG,
  normalizePlan,
  planPeriodEnd,
  type PlanTier,
} from '@/lib/plans';
import { loadPlanPricing } from '@/lib/plan-config-server';

type PaidTier = Exclude<PlanTier, 'free'>;

type PayPalLink = { href?: string; rel?: string; method?: string };

export type PayPalTransaction = {
  id: string;
  status?: string;
  time?: string;
  amount_with_breakdown?: {
    gross_amount?: { value?: string; currency_code?: string };
  };
};

export type PayPalTransactionList = {
  transactions?: PayPalTransaction[];
  total_items?: number;
  total_pages?: number;
};

export type PayPalSubscription = {
  id: string;
  plan_id?: string;
  status?: string;
  custom_id?: string;
  create_time?: string;
  subscriber?: { email_address?: string; payer_id?: string };
  links?: PayPalLink[];
};

export type PayPalEvent = {
  id?: string;
  event_type?: string;
  resource?: Record<string, unknown>;
};

export type PayPalConfig = {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  webhookId?: string;
  planIds: Partial<Record<PaidTier, string>>;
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
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const baseUrl = (
    process.env.PAYPAL_API_BASE?.trim() ||
    (process.env.PAYPAL_ENV?.trim().toLowerCase() === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com')
  ).replace(/\/+$/, '');
  if (!/^https:\/\//i.test(baseUrl))
    throw new PayPalError('PAYPAL_API_BASE must be an HTTPS URL.', 503);
  return {
    baseUrl,
    clientId,
    clientSecret,
    webhookId: process.env.PAYPAL_WEBHOOK_ID?.trim() || undefined,
    planIds: {
      pro: process.env.PAYPAL_PRO_PLAN_ID?.trim() || undefined,
      ultra: process.env.PAYPAL_ULTRA_PLAN_ID?.trim() || undefined,
    },
  };
}

export { paypalManagementUrl } from '@/lib/paypal-url';

let tokenCache: { key: string; token: string; expiresAt: number } | null = null;

async function accessToken(config: PayPalConfig) {
  const key = `${config.baseUrl}|${config.clientId}`;
  if (tokenCache?.key === key && tokenCache.expiresAt > Date.now() + 60_000)
    return tokenCache.token;
  const response = await fetch(`${config.baseUrl}/v1/oauth2/token`, {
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

export async function createPayPalSubscription(input: {
  plan: PlanTier;
  uid: string;
  email?: string;
  returnUrl: string;
  cancelUrl: string;
}) {
  if (input.plan === 'free') throw new PayPalError('Choose a paid plan to subscribe.', 400);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal checkout is not configured on the server.', 503);
  const planId = config.planIds[input.plan];
  if (!planId)
    throw new PayPalError(
      `${PLAN_CATALOG[input.plan].name} PayPal checkout is not configured.`,
      503,
    );

  const payload = {
    plan_id: planId,
    custom_id: input.uid,
    ...(input.email ? { subscriber: { email_address: input.email } } : {}),
    application_context: {
      brand_name: 'FinKeep',
      locale: 'en-US',
      shipping_preference: 'NO_SHIPPING',
      user_action: 'SUBSCRIBE_NOW',
      return_url: input.returnUrl,
      cancel_url: input.cancelUrl,
    },
  };
  const idempotencyKey = createHash('sha256')
    .update(`${input.uid}:${input.plan}:${Math.floor(Date.now() / 1800000)}`)
    .digest('hex');
  const subscription = await paypalRequest<PayPalSubscription>(
    config,
    '/v1/billing/subscriptions',
    { method: 'POST', body: JSON.stringify(payload) },
    idempotencyKey,
  );
  const approval = subscription.links?.find(
    (link) => link.rel === 'approve' || link.rel === 'payer-action',
  )?.href;
  if (typeof approval !== 'string' || !/^https:\/\//i.test(approval)) {
    console.error('PayPal create subscription returned no approval link:', subscription.id);
    throw new PayPalError('PayPal did not return a checkout link. Please try again.', 502);
  }
  return { id: subscription.id, url: approval };
}

export async function getPayPalSubscription(subscriptionId: string) {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(subscriptionId))
    throw new PayPalError('Invalid PayPal subscription.', 400);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  return paypalRequest<PayPalSubscription>(
    config,
    `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`,
  );
}

export function normalizePayPalStatus(status: unknown) {
  switch (String(status ?? '').toUpperCase()) {
    case 'ACTIVE':
    case 'TRIALING':
      return 'active';
    case 'APPROVAL_PENDING':
    case 'APPROVED':
      return 'pending';
    case 'SUSPENDED':
      return 'suspended';
    case 'CANCELLED':
    case 'CANCELED':
      return 'canceled';
    case 'EXPIRED':
      return 'expired';
    default:
      return String(status ?? 'unknown').toLowerCase();
  }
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

export async function applyPayPalSubscription(
  db: Firestore,
  subscription: PayPalSubscription,
  statusOverride?: string,
  expiryDate?: string,
) {
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  const uid = typeof subscription.custom_id === 'string' ? subscription.custom_id.trim() : '';
  if (!uid || !subscription.id)
    throw new PayPalError('PayPal subscription is missing its FinKeep account.', 400);
  const tier: PaidTier | null =
    subscription.plan_id === config.planIds.pro
      ? 'pro'
      : subscription.plan_id === config.planIds.ultra
        ? 'ultra'
        : null;
  const status = normalizePayPalStatus(statusOverride ?? subscription.status);
  const created = epochSeconds(subscription.create_time);
  const pricing = tier ? await loadPlanPricing(db, tier) : null;
  const ref = db.collection('subscriptions').doc(uid);
  const mappingRef = db.collection('paypalSubscriptions').doc(subscription.id);

  let result: { uid: string; plan: PlanTier; status: string; expiresAt: string | null } = {
    uid,
    plan: 'free',
    status,
    expiresAt: null,
  };

  await db.runTransaction(async (tx) => {
    const previous = (await tx.get(ref)).data();
    const sameSubscription = previous?.subscription === subscription.id;
    const now = new Date();
    const previousExpiry = validExpiry(previous?.expiresAt);
    const previousExpired = !!previousExpiry && Date.parse(previousExpiry) <= now.getTime();
    const previousActive =
      !!previous &&
      ACTIVE_SUBSCRIPTION_STATUSES.includes(String(previous.status)) &&
      !previousExpired;
    if (typeof previous?.created === 'number' && previous.created > created) {
      result = {
        uid,
        plan: (previous?.plan as PlanTier) || 'free',
        status: String(previous?.status || status),
        expiresAt: previousExpiry ?? null,
      };
      return;
    }
    // A pending or canceled subscription must not replace a different active one,
    // while a newer active subscription may replace an older active record.
    if (
      previousActive &&
      !sameSubscription &&
      (!ACTIVE_SUBSCRIPTION_STATUSES.includes(status) ||
        (typeof previous.created === 'number' && previous.created >= created))
    ) {
      result = {
        uid,
        plan: (previous?.plan as PlanTier) || 'free',
        status: String(previous?.status || status),
        expiresAt: previousExpiry ?? null,
      };
      return;
    }

    let expiresAt = validExpiry(expiryDate) ?? null;
    if (!expiresAt && ACTIVE_SUBSCRIPTION_STATUSES.includes(status) && tier) {
      // Same subscription and same plan keeps its paid period (e.g. later webhook or return refresh).
      const samePlan = normalizePlan(previous?.plan ?? previous?.tier) === tier;
      if (sameSubscription && samePlan && previousExpiry && !previousExpired) {
        expiresAt = previousExpiry;
      } else {
        const end = planPeriodEnd(tier, now, pricing?.interval);
        expiresAt = end ? end.toISOString() : null;
      }
    } else if (!expiresAt && previousExpiry) {
      expiresAt = previousExpiry;
    }

    const expiryPassed = !!expiresAt && Date.parse(expiresAt) <= now.getTime();
    const active = ACTIVE_SUBSCRIPTION_STATUSES.includes(status) && !expiryPassed;
    const effectiveStatus = ACTIVE_SUBSCRIPTION_STATUSES.includes(status) && expiryPassed ? 'expired' : status;
    const plan: PlanTier = active && tier ? tier : 'free';

    tx.set(ref, {
      uid,
      created,
      provider: 'paypal',
      customer:
        subscription.subscriber?.payer_id ||
        subscription.subscriber?.email_address ||
        subscription.custom_id ||
        uid,
      subscription: subscription.id,
      status: effectiveStatus,
      plan,
      tier: plan,
      pro: plan !== 'free',
      ultra: plan === 'ultra',
      billingModel: tier ? PLAN_CATALOG[tier].billingModel || 'recurring' : null,
      interval: tier ? pricing?.interval || PLAN_CATALOG[tier].interval || null : null,
      promoPercent:
        tier && pricing?.promoEnabled ? pricing.promoPercent : null,
      paypalPlanId: subscription.plan_id || null,
      expiresAt,
    });
    tx.set(mappingRef, {
      uid,
      subscription: subscription.id,
      plan: tier ?? 'free',
      status: effectiveStatus,
      updatedAt: new Date().toISOString(),
    });
    result = { uid, plan, status: effectiveStatus, expiresAt };
  });

  return result;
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

export async function recordPayPalPayment(db: Firestore, resource: Record<string, unknown>) {
  const saleId = typeof resource.id === 'string' ? resource.id : '';
  const subscriptionId =
    typeof resource.billing_agreement_id === 'string' ? resource.billing_agreement_id : '';
  if (!saleId || !subscriptionId) return;
  const amount = resource.amount as { total?: unknown; currency?: unknown } | undefined;
  const total = Number(amount?.total);
  const currency = typeof amount?.currency === 'string' ? amount.currency : 'USD';
  if (!Number.isFinite(total)) return;

  let uid = '';
  const mapping = (await db.collection('paypalSubscriptions').doc(subscriptionId).get()).data();
  if (typeof mapping?.uid === 'string') uid = mapping.uid;
  if (!uid) {
    const snap = await db
      .collection('subscriptions')
      .where('subscription', '==', subscriptionId)
      .limit(1)
      .get();
    uid = snap.docs[0]?.id || '';
  }

  const createTime =
    typeof resource.create_time === 'string' ? Date.parse(resource.create_time) : NaN;
  const doc = db.collection('payments').doc(saleId);
  const existing = (await doc.get()).data();
  await doc.set(
    {
      provider: 'paypal',
      source: existing?.source || 'sale',
      status: existing?.status === 'refunded' ? 'refunded' : 'completed',
      customer: uid || subscriptionId,
      subscription: subscriptionId,
      created: Number.isFinite(createTime)
        ? Math.floor(createTime / 1000)
        : Math.floor(Date.now() / 1000),
      amount: Math.round(total * 10 ** currencyDecimals(currency)),
      currency: currency.toLowerCase(),
    },
    { merge: true },
  );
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

function assertSubscriptionId(subscriptionId: string) {
  if (!/^[A-Za-z0-9-]{3,80}$/.test(subscriptionId))
    throw new PayPalError('Invalid PayPal subscription.', 400);
}

function approvalLink(links?: PayPalLink[]) {
  const href = links?.find((link) => link.rel === 'approve' || link.rel === 'payer-action')?.href;
  return typeof href === 'string' && /^https:\/\//i.test(href) ? href : null;
}

function actionKey(subscriptionId: string, action: string) {
  return createHash('sha256')
    .update(`${subscriptionId}:${action}:${Math.floor(Date.now() / 1800000)}`)
    .digest('hex');
}

/** Verify a subscription belongs to a FinKeep account before acting on it. */
export async function verifyOwnedPayPalSubscription(
  db: Firestore,
  subscriptionId: string,
  uid: string,
) {
  const subscription = await getPayPalSubscription(subscriptionId);
  if (subscription.custom_id?.trim() !== uid)
    throw new PayPalError('This PayPal subscription does not belong to your account.', 403);
  const mapping = (await db.collection('paypalSubscriptions').doc(subscriptionId).get()).data();
  if (mapping && mapping.uid !== uid)
    throw new PayPalError('This PayPal subscription does not belong to your account.', 403);
  return subscription;
}

/** Revise an active subscription to another paid plan; buyer approval is required. */
export async function revisePayPalSubscription(input: {
  subscriptionId: string;
  plan: PaidTier;
  returnUrl: string;
  cancelUrl: string;
}) {
  assertSubscriptionId(input.subscriptionId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal checkout is not configured on the server.', 503);
  const planId = config.planIds[input.plan];
  if (!planId)
    throw new PayPalError(
      `${PLAN_CATALOG[input.plan].name} PayPal checkout is not configured.`,
      503,
    );
  const response = await paypalRequest<{ links?: PayPalLink[]; plan_id?: string }>(
    config,
    `/v1/billing/subscriptions/${encodeURIComponent(input.subscriptionId)}/revise`,
    {
      method: 'POST',
      body: JSON.stringify({
        plan_id: planId,
        application_context: {
          brand_name: 'FinKeep',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'SUBSCRIBE_NOW',
          return_url: input.returnUrl,
          cancel_url: input.cancelUrl,
        },
      }),
    },
    actionKey(`${input.subscriptionId}:${planId}`, 'revise'),
  );
  const url = approvalLink(response.links);
  if (!url) {
    console.error('PayPal revise subscription returned no approval link:', input.subscriptionId);
    throw new PayPalError('PayPal did not return a plan change link. Please try again.', 502);
  }
  return { id: input.subscriptionId, planId, url };
}

export async function paypalSubscriptionAction(
  subscriptionId: string,
  action: 'cancel' | 'suspend' | 'activate',
) {
  assertSubscriptionId(subscriptionId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  await paypalRequest<unknown>(
    config,
    `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/${action}`,
    { method: 'POST' },
    actionKey(subscriptionId, action),
  );
  return getPayPalSubscription(subscriptionId);
}

/** Capture an authorized payment on a subscription (only for authorized billing plans). */
export async function capturePayPalSubscriptionPayment(subscriptionId: string) {
  assertSubscriptionId(subscriptionId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  return paypalRequest<PayPalTransaction | undefined>(
    config,
    `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/capture`,
    { method: 'POST' },
    actionKey(subscriptionId, 'capture'),
  );
}

export async function listPayPalSubscriptionTransactions(
  subscriptionId: string,
  startTime: string,
  endTime: string,
) {
  assertSubscriptionId(subscriptionId);
  const config = paypalConfig();
  if (!config) throw new PayPalError('PayPal is not configured on the server.', 503);
  const params = new URLSearchParams({ start_time: startTime, end_time: endTime });
  return paypalRequest<PayPalTransactionList>(
    config,
    `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/transactions?${params}`,
  );
}

export function paypalTransactionPayment(
  transaction: PayPalTransaction,
  context: { uid?: string; subscription?: string },
) {
  const gross = transaction.amount_with_breakdown?.gross_amount;
  const total = Number(gross?.value);
  if (!transaction.id || !Number.isFinite(total)) return null;
  const currency = (gross?.currency_code || 'USD').toLowerCase();
  const time = transaction.time ? Date.parse(transaction.time) : NaN;
  return {
    id: transaction.id,
    fields: {
      provider: 'paypal',
      source: 'capture',
      status: String(transaction.status || 'COMPLETED').toLowerCase(),
      customer: context.uid || context.subscription || '',
      subscription: context.subscription || '',
      created: Number.isFinite(time)
        ? Math.floor(time / 1000)
        : Math.floor(Date.now() / 1000),
      amount: Math.round(total * 10 ** currencyDecimals(currency)),
      currency,
    },
  };
}

/** Idempotently save a captured/transaction payment without losing refund state. */
export async function savePayPalTransactionPayment(
  db: Firestore,
  transaction: PayPalTransaction,
  context: { uid?: string; subscription?: string },
) {
  const payment = paypalTransactionPayment(transaction, context);
  if (!payment || !payment.fields.customer) return null;
  const doc = db.collection('payments').doc(payment.id);
  const existing = (await doc.get()).data();
  await doc.set(
    {
      ...payment.fields,
      ...(existing?.source ? { source: existing.source } : {}),
      ...(existing?.status === 'refunded' ? { status: 'refunded' } : {}),
      ...(existing?.refundedAt ? { refundedAt: existing.refundedAt } : {}),
    },
    { merge: true },
  );
  return payment.id;
}

/** Idempotently record completed subscription transactions from PayPal. */
export async function syncPayPalPayments(
  db: Firestore,
  subscriptionId: string,
  days = 35,
) {
  const mapping = (await db.collection('paypalSubscriptions').doc(subscriptionId).get()).data();
  let uid = typeof mapping?.uid === 'string' ? mapping.uid : '';
  if (!uid) {
    const snap = await db
      .collection('subscriptions')
      .where('subscription', '==', subscriptionId)
      .limit(1)
      .get();
    uid = snap.docs[0]?.id || '';
  }
  const now = Date.now();
  let start = now - Math.max(1, days) * 86_400_000;
  let saved = 0;
  while (start < now) {
    const end = Math.min(start + 30 * 86_400_000, now);
    const page = await listPayPalSubscriptionTransactions(
      subscriptionId,
      new Date(start).toISOString(),
      new Date(end).toISOString(),
    );
    for (const transaction of page.transactions || []) {
      if (!['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(String(transaction.status)))
        continue;
      if (
        await savePayPalTransactionPayment(db, transaction, {
          uid,
          subscription: subscriptionId,
        })
      )
        saved++;
    }
    start = end;
  }
  return saved;
}

/** Refund a recorded PayPal sale or captured subscription payment. */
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

import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import { loadPlanPricing } from '@/lib/plan-config-server';
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  planTermMonths,
  resolveSubscriptionPlan,
  type BillingInterval,
  type PlanTier,
} from '@/lib/plans';
import {
  createPayPalOrder,
  PayPalError,
  type PayPalOrderRecord,
} from '@/lib/paypal';
import { checkoutOrigin } from '@/lib/site-url';

export async function OPTIONS(request: Request) {
  return preflight(request);
}
export async function GET(request: Request) {
  return withApiCors(request, await overview(request));
}
export async function POST(request: Request) {
  return withApiCors(request, await billing(request));
}

type PaidTier = Exclude<PlanTier, 'free'>;

async function overview(request: Request) {
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return Response.json({ error: identity.error }, { status: identity.status });
  const { db } = initializeFirebase();
  const current = (await db.collection('subscriptions').doc(identity.uid).get()).data() || {};
  const rawStatus = String(current.status || 'none');
  const expiry = typeof current.expiresAt === 'string' ? Date.parse(current.expiresAt) : NaN;
  const expired =
    !!current.expiresAt &&
    Number.isFinite(expiry) &&
    expiry <= Date.now() &&
    ACTIVE_SUBSCRIPTION_STATUSES.includes(rawStatus);
  const status = expired ? 'expired' : rawStatus;
  const plan = resolveSubscriptionPlan({ ...current, status });
  const interval: BillingInterval | null =
    current.interval === 'month' || current.interval === 'year' ? current.interval : null;
  const periodMonths =
    current.periodMonths === 1 || current.periodMonths === 12
      ? current.periodMonths
      : plan !== 'free'
        ? planTermMonths(plan, interval ?? undefined)
        : null;
  const payments = (
    await db.collection('payments').where('customer', '==', identity.uid).limit(20).get()
  ).docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as { created?: number; [key: string]: unknown }) }))
    .sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
    .slice(0, 12);
  return Response.json({
    plan,
    status,
    provider: current.provider || 'paypal',
    interval,
    periodMonths,
    orderId: current.orderId || null,
    captureId: current.captureId || null,
    created: current.created || null,
    expiresAt: current.expiresAt || null,
    payments,
  });
}

async function billing(request: Request) {
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return Response.json({ error: identity.error }, { status: identity.status });

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const plan = body.plan === undefined ? undefined : String(body.plan);
  if (plan !== 'pro' && plan !== 'ultra')
    return Response.json({ error: 'Choose Pro or Ultra to subscribe.' }, { status: 400 });
  const action = body.action === undefined ? undefined : String(body.action);
  if (action !== undefined && action !== 'pay-one-time' && action !== 'checkout')
    return Response.json({ error: 'Unsupported billing action.' }, { status: 400 });
  const site = checkoutOrigin(request);
  if (!site) return Response.json({ error: 'Checkout requires a valid HTTPS site URL.' }, { status: 503 });

  let stage: 'pricing' | 'paypal' | 'order' = 'pricing';
  try {
    const { app, db, credentialError } = initializeFirebase();
    if (credentialError)
      return Response.json({ error: 'Checkout server configuration error: invalid Firebase Admin service account or private key.' }, { status: 503 });
    const requested: PaidTier = plan === 'ultra' ? 'ultra' : 'pro';
    const pricing = await loadPlanPricing(db, requested, app.options.projectId);
    const periodMonths = planTermMonths(requested, pricing.interval);
    const amountMinor = Math.round(pricing.finalPrice * 100);
    if (!periodMonths || !Number.isFinite(amountMinor) || amountMinor <= 0)
      return Response.json(
        { error: 'This plan is not available for checkout.' },
        { status: 400 },
      );

    stage = 'paypal';
    const result = await createPayPalOrder({
      plan: requested,
      interval: pricing.interval,
      months: periodMonths,
      amount: pricing.finalPrice,
      uid: identity.uid,
      returnUrl: `${site}/api/paypal/return`,
      cancelUrl: `${site}/dashboard/pricing?checkout=cancelled`,
    });
    const order: PayPalOrderRecord = {
      uid: identity.uid,
      plan: requested,
      interval: pricing.interval,
      periodMonths,
      amount: amountMinor,
      currency: 'usd',
      promoPercent:
        pricing.promoEnabled && pricing.promoPercent > 0 ? pricing.promoPercent : null,
      status: 'created',
      createdAt: new Date().toISOString(),
    };
    stage = 'order';
    await db.collection('paypalOrders').doc(result.id).create(order);
    // Access is granted only after the capture is confirmed by the return route
    // or the verified PAYMENT.CAPTURE.COMPLETED webhook.
    return Response.json({
      url: result.url,
      mode: 'checkout',
      orderId: result.id,
      periodMonths,
      interval: pricing.interval,
    });
  } catch (error) {
    if (error instanceof PayPalError)
      return Response.json({ error: error.message }, { status: error.status });
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const message = error instanceof Error ? error.message : '';
    const reason =
      stage === 'paypal' ? 'The checkout server could not reach PayPal.' :
      ['7', '403'].includes(code) || /permission.denied|insufficient permissions/i.test(message) ? 'Firestore denied server access.' :
      code === '16' || /credential|invalid_grant|project id|private key|unauthenticated/i.test(message) ? 'Firebase Admin authentication failed.' :
      ['5', '404'].includes(code) ? 'The configured Firestore database was not found.' :
      'Firestore did not complete the request.';
    console.error('Billing request failed:', { stage, code, reason });
    const operation = { pricing: 'load plan pricing', paypal: 'open PayPal', order: 'save the checkout order' };
    return Response.json({ stage, error: `Could not ${operation[stage]}. ${reason}` }, { status: stage === 'paypal' ? 502 : 503 });
  }
}

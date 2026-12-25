import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import { loadPlanPricing } from '@/lib/plan-config-server';
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  PLAN_CATALOG,
  isSubscriptionActive,
  normalizePlan,
  planTermMonths,
  resolveSubscriptionPlan,
  type PlanTier,
} from '@/lib/plans';
import {
  applyPayPalSubscription,
  capturePayPalSubscriptionPayment,
  createPayPalSubscription,
  normalizePayPalStatus,
  paypalConfig,
  paypalManagementUrl,
  PayPalError,
  paypalSubscriptionAction,
  revisePayPalSubscription,
  savePayPalTransactionPayment,
  syncPayPalPayments,
  verifyOwnedPayPalSubscription,
} from '@/lib/paypal';
import { siteOrigin } from '@/lib/site-url';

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
type Action = 'manage' | 'change' | 'cancel' | 'suspend' | 'activate' | 'capture' | 'sync' | 'pay-one-time';
const ACTIONS: Action[] = ['manage', 'change', 'cancel', 'suspend', 'activate', 'capture', 'sync', 'pay-one-time'];

function notConfigured() {
  return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
}

async function overview(request: Request) {
  if (!(await billingEnabled())) return notConfigured();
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
  const subscription = typeof current.subscription === 'string' ? current.subscription : null;
  const payments = (
    await db.collection('payments').where('customer', '==', identity.uid).limit(20).get()
  ).docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as { created?: number; [key: string]: unknown }) }))
    .sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
    .slice(0, 12);
  return Response.json({
    plan: resolveSubscriptionPlan({ ...current, status }),
    status,
    provider: current.provider || 'paypal',
    subscription,
    paypalPlanId: current.paypalPlanId || null,
    created: current.created || null,
    expiresAt: current.expiresAt || null,
    managementUrl:
      subscription && ACTIVE_SUBSCRIPTION_STATUSES.includes(status) ? paypalManagementUrl() : null,
    payments,
  });
}

async function billing(request: Request) {
  if (!(await billingEnabled())) return notConfigured();
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return Response.json({ error: identity.error }, { status: identity.status });

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    /* Legacy clients without a JSON body default to Pro checkout below. */
  }
  const plan = body.plan === undefined ? undefined : String(body.plan);
  if (plan !== undefined && plan !== 'pro' && plan !== 'ultra')
    return Response.json({ error: 'Choose Pro or Ultra to subscribe.' }, { status: 400 });
  const action = body.action === undefined ? undefined : String(body.action);
  if (action !== undefined && !ACTIONS.includes(action as Action))
    return Response.json({ error: 'Unsupported billing action.' }, { status: 400 });
  if (action === 'change' && !plan)
    return Response.json({ error: 'Choose a plan to switch to.' }, { status: 400 });
  const site = siteOrigin();
  if (!site) return notConfigured();

  try {
    const { db } = initializeFirebase();
    const current = (await db.collection('subscriptions').doc(identity.uid).get()).data();
    const subscriptionId =
      current?.provider === 'paypal' && typeof current.subscription === 'string'
        ? current.subscription
        : '';
    const isActive = isSubscriptionActive(current);
    const currentPlan = isActive ? normalizePlan(current?.plan ?? current?.tier) : 'free';

    if (action === 'manage' || (!action && isActive && subscriptionId && (!plan || normalizePlan(plan) === currentPlan)))
      return Response.json({ url: paypalManagementUrl(), mode: 'manage' });

    if (action === 'cancel' || action === 'suspend' || action === 'activate') {
      if (!subscriptionId)
        return Response.json({ error: 'No PayPal subscription is linked to your account.' }, { status: 409 });
      await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
      const latest = await paypalSubscriptionAction(subscriptionId, action);
      return Response.json({ ok: true, ...(await applyPayPalSubscription(db, latest)) });
    }

    if (action === 'sync') {
      if (!subscriptionId)
        return Response.json({ error: 'No PayPal subscription is linked to your account.' }, { status: 409 });
      const latest = await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
      const result = await applyPayPalSubscription(db, latest);
      const paymentsSynced = await syncPayPalPayments(db, subscriptionId, 35);
      return Response.json({ ok: true, ...result, paymentsSynced });
    }

    if (action === 'capture') {
      if (!subscriptionId)
        return Response.json({ error: 'No PayPal subscription is linked to your account.' }, { status: 409 });
      await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
      const transaction = await capturePayPalSubscriptionPayment(subscriptionId);
      if (!transaction) return Response.json({ ok: true, pending: true });
      const payment = await savePayPalTransactionPayment(db, transaction, {
        uid: identity.uid,
        subscription: subscriptionId,
      });
      return Response.json({ ok: true, payment });
    }

    if (action === 'pay-one-time' || (action === undefined && plan)) {
      const requested: PaidTier = plan === 'ultra' ? 'ultra' : 'pro';
      const pricing = await loadPlanPricing(db, requested);
      const periodMonths = planTermMonths(requested, pricing.interval);
      if (!periodMonths)
        return Response.json({ error: 'This plan is not available for one-time checkout.' }, { status: 400 });

      const result = await createPayPalSubscription({
        plan: requested,
        uid: identity.uid,
        email: identity.email,
        returnUrl: `${site}/api/paypal/return?period=${periodMonths}&interval=${pricing.interval}`,
        cancelUrl: `${site}/dashboard/pricing?checkout=cancelled`,
      });
      // Access is granted only after PayPal approval is confirmed by the return
      // route or the verified webhook. applyPayPalSubscription sets expiresAt
      // from the saved plan's access period (Monthly = 1 month, Yearly = 12 months).
      return Response.json({
        url: result.url,
        mode: 'checkout-one-time',
        periodMonths,
        interval: pricing.interval,
      });
    }

    const requested: PaidTier = plan === 'ultra' ? 'ultra' : 'pro';
    if (subscriptionId && isActive) {
      const latest = await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
      if (ACTIVE_SUBSCRIPTION_STATUSES.includes(normalizePayPalStatus(latest.status))) {
        if (latest.plan_id === paypalConfig()?.planIds[requested])
          return Response.json({ url: paypalManagementUrl(), mode: 'manage' });
        const revision = await revisePayPalSubscription({
          subscriptionId,
          plan: requested,
          returnUrl: `${site}/api/paypal/return`,
          cancelUrl: `${site}/dashboard/pricing?checkout=cancelled`,
        });
        return Response.json({ url: revision.url, mode: 'change' });
      }
    }

    const result = await createPayPalSubscription({
      plan: requested,
      uid: identity.uid,
      email: identity.email,
      returnUrl: `${site}/api/paypal/return`,
      cancelUrl: `${site}/dashboard/pricing?checkout=cancelled`,
    });
    return Response.json({ url: result.url, mode: 'checkout' });
  } catch (error) {
    if (error instanceof PayPalError)
      return Response.json({ error: error.message }, { status: error.status });
    console.error('Billing request failed:', error);
    return Response.json(
      { error: 'Billing is temporarily unavailable. Please try again.' },
      { status: 502 },
    );
  }
}

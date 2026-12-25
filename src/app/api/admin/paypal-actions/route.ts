import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyAdminRequest } from '@/lib/server-auth';
import { ACTIVE_SUBSCRIPTION_STATUSES, normalizePlan, type PlanTier } from '@/lib/plans';
import {
  applyPayPalSubscription,
  capturePayPalSubscriptionPayment,
  getPayPalSubscription,
  paypalConfig,
  paypalManagementUrl,
  PayPalError,
  paypalSubscriptionAction,
  refundPayPalPayment,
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
  return withApiCors(request, await action(request));
}

type AdminAction = 'sync' | 'cancel' | 'suspend' | 'activate' | 'capture' | 'refund' | 'revise';
const ALLOWED: AdminAction[] = ['sync', 'cancel', 'suspend', 'activate', 'capture', 'refund', 'revise'];

function notConfigured() {
  return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

async function overview(request: Request) {
  if (!(await billingEnabled())) return notConfigured();
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  const { db } = initializeFirebase();
  const requestedUid = new URL(request.url).searchParams.get('uid');
  const uid = requestedUid?.trim() || admin.uid;
  const current = (await db.collection('subscriptions').doc(uid).get()).data() || {};
  const rawStatus = String(current.status || 'none');
  const expiry = typeof current.expiresAt === 'string' ? Date.parse(current.expiresAt) : NaN;
  const expired =
    !!current.expiresAt &&
    Number.isFinite(expiry) &&
    expiry <= Date.now() &&
    ACTIVE_SUBSCRIPTION_STATUSES.includes(rawStatus);
  const status = expired ? 'expired' : rawStatus;
  const subscription = typeof current.subscription === 'string' ? current.subscription : null;
  return Response.json({
    uid,
    plan: expired ? 'free' : normalizePlan(current.plan ?? current.tier),
    status,
    provider: current.provider || 'paypal',
    subscription,
    expiresAt: current.expiresAt || null,
    managementUrl:
      subscription && ACTIVE_SUBSCRIPTION_STATUSES.includes(status) ? paypalManagementUrl() : null,
  });
}

async function resolveOwnerUid(
  db: ReturnType<typeof initializeFirebase>['db'],
  subscriptionId: string,
  requestedUid: string,
  fallbackUid: string,
) {
  if (requestedUid) return requestedUid;
  if (subscriptionId) {
    const mapping = (await db.collection('paypalSubscriptions').doc(subscriptionId).get()).data();
    if (typeof mapping?.uid === 'string' && mapping.uid) return mapping.uid;
    const snap = await db
      .collection('subscriptions')
      .where('subscription', '==', subscriptionId)
      .limit(1)
      .get();
    if (snap.docs[0]) return snap.docs[0].id;
  }
  return fallbackUid;
}

async function action(request: Request) {
  if (!(await billingEnabled())) return notConfigured();
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const act = text(body.action);
  if (!ALLOWED.includes(act as AdminAction))
    return Response.json({ error: 'Unsupported action.' }, { status: 400 });

  const { db } = initializeFirebase();
  const subscriptionId = text(body.subscriptionId);
  const requestedUid = text(body.uid);
  const needsSubscription = act !== 'refund';
  if (needsSubscription && !subscriptionId)
    return Response.json({ error: 'subscriptionId is required.' }, { status: 400 });

  const uid = await resolveOwnerUid(db, subscriptionId, requestedUid, admin.uid);
  if (needsSubscription && !uid)
    return Response.json({ error: 'Could not resolve the subscription owner.' }, { status: 404 });

  try {
    switch (act as AdminAction) {
      case 'sync': {
        await verifyOwnedPayPalSubscription(db, subscriptionId, uid);
        const latest = await getPayPalSubscription(subscriptionId);
        const result = await applyPayPalSubscription(db, latest);
        const paymentsSynced = await syncPayPalPayments(db, subscriptionId, 35);
        return Response.json({ ok: true, ...result, paymentsSynced });
      }

      case 'cancel':
      case 'suspend':
      case 'activate': {
        await verifyOwnedPayPalSubscription(db, subscriptionId, uid);
        await paypalSubscriptionAction(subscriptionId, act as 'cancel' | 'suspend' | 'activate');
        const latest = await getPayPalSubscription(subscriptionId);
        const result = await applyPayPalSubscription(db, latest);
        return Response.json({ ok: true, ...result });
      }

      case 'capture': {
        await verifyOwnedPayPalSubscription(db, subscriptionId, uid);
        const transaction = await capturePayPalSubscriptionPayment(subscriptionId);
        if (!transaction) return Response.json({ ok: true, pending: true });
        const payment = await savePayPalTransactionPayment(db, transaction, {
          uid,
          subscription: subscriptionId,
        });
        return Response.json({ ok: true, payment });
      }

      case 'refund': {
        const paymentId = text(body.paymentId);
        if (!paymentId) return Response.json({ error: 'paymentId is required.' }, { status: 400 });
        const amount = typeof body.amount === 'number' ? body.amount : undefined;
        await refundPayPalPayment(db, paymentId, amount);
        return Response.json({ ok: true });
      }

      case 'revise': {
        await verifyOwnedPayPalSubscription(db, subscriptionId, uid);
        const requested = normalizePlan(body.plan) as PlanTier;
        if (requested === 'free')
          return Response.json({ error: 'Choose Pro or Ultra.' }, { status: 400 });
        if (!paypalConfig()?.planIds[requested])
          return Response.json({ error: 'Plan not configured in PayPal.' }, { status: 503 });
        const site = siteOrigin();
        if (!site) return notConfigured();
        const revision = await revisePayPalSubscription({
          subscriptionId,
          plan: requested,
          returnUrl: `${site}/api/paypal/return`,
          cancelUrl: `${site}/dashboard/pricing?checkout=cancelled`,
        });
        return Response.json({ ok: true, url: revision.url, planId: revision.planId });
      }
    }
  } catch (error) {
    if (error instanceof PayPalError)
      return Response.json({ error: error.message }, { status: error.status });
    console.error('Admin PayPal action failed:', error);
    return Response.json({ error: 'Action failed. Please try again.' }, { status: 502 });
  }

  return Response.json({ error: 'Unsupported action.' }, { status: 400 });
}

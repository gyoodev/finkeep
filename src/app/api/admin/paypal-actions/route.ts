import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import {
  paypalConfig,
  revisePayPalSubscription,
  paypalSubscriptionAction,
  capturePayPalSubscriptionPayment,
  syncPayPalPayments,
  verifyOwnedPayPalSubscription,
  applyPayPalSubscription,
  getPayPalSubscription,
  type PayPalSubscription,
} from '@/lib/paypal';
import { PayPalError } from '@/lib/paypal';
import { siteOrigin } from '@/lib/site-url';
import type { Firestore } from 'firebase-admin/firestore';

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

function notConfigured() {
  return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
}

async function overview(request: Request) {
  if (process.env.NEXT_PUBLIC_BILLING !== 'true') return notConfigured();
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return Response.json({ error: identity.error }, { status: identity.status });
  const { db } = initializeFirebase();
  const current = (await db.collection('subscriptions').doc(identity.uid).get()).data() || {};
  const status = String(current.status || 'none');
  const subscription = typeof current.subscription === 'string' ? current.subscription : null;
  return Response.json({
    plan: current.plan ?? current.tier,
    status,
    provider: current.provider || 'paypal',
    subscription,
    managementUrl: subscription && ['active', 'trialing'].includes(status) ? paypalManagementUrl() : null,
  });
}

async function action(request: Request) {
  if (process.env.NEXT_PUBLIC_BILLING !== 'true') return notConfigured();
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return Response.json({ error: identity.error }, { status: identity.status });

  const body = await request.json();
  const act = String(body?.action || '');
  const allowed: AdminAction[] = ['sync', 'cancel', 'suspend', 'activate', 'capture', 'refund', 'revise'];

  if (!allowed.includes(act as AdminAction))
    return Response.json({ error: 'Unsupported action.' }, { status: 400 });

  // Admin role check
  const { db } = initializeFirebase();
  const adminCheck = await db.collection('users').doc(identity.uid).get();
  const admin = adminCheck.exists && adminCheck.data()?.role === 'admin';
  if (!admin) return Response.json({ error: 'Admin access required.' }, { status: 403 });

  const subscriptionId =
    body?.subscriptionId || (await db.collection('subscriptions').doc(identity.uid).get()).data()?.subscription || '';

  try {
    switch (act) {
      case 'sync': {
        if (!subscriptionId) return Response.json({ error: 'No PayPal subscription linked.' }, { status: 409 });
        await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
        const latest = await getPayPalSubscription(subscriptionId);
        await applyPayPalSubscription(db, latest as PayPalSubscription);
        const paymentsSynced = await syncPayPalPayments(db, subscriptionId, 35);
        return Response.json({ ok: true, paymentsSynced });
      }

      case 'cancel': case 'suspend': case 'activate':
        if (!subscriptionId) return Response.json({ error: 'No PayPal subscription linked.' }, { status: 409 });
        await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
        await paypalSubscriptionAction(subscriptionId, act as 'cancel' | 'suspend' | 'activate');
        const latest2 = await getPayPalSubscription(subscriptionId);
        await applyPayPalSubscription(db, latest2 as PayPalSubscription);
        return Response.json({ ok: true, ...(await applyPayPalSubscription(db, latest2 as PayPalSubscription)) });

      case 'capture':
        if (!subscriptionId) return Response.json({ error: 'No PayPal subscription linked.' }, { status: 409 });
        await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
        const transaction = await capturePayPalSubscriptionPayment(subscriptionId);
        if (!transaction) return Response.json({ ok: true, pending: true });
        const dbDoc = db.collection('payments').doc(transaction!.id);
        await dbDoc.set(
          {
            provider: 'paypal',
            source: 'capture',
            status: 'completed',
            customer: identity.uid,
            subscription: subscriptionId,
            created: Math.floor(Date.now() / 1000),
            amount: Math.round((transaction.amount_with_breakdown?.gross_amount?.value || 0) * 100),
            currency: (transaction.amount_with_breakdown?.gross_amount?.currency_code || 'USD').toLowerCase(),
          },
          { merge: true }
        );
        return Response.json({ ok: true, payment: transaction.id });

      case 'refund': {
        const paymentId = String(body?.paymentId || '');
        if (!paymentId) return Response.json({ error: 'paymentId required.' }, { status: 400 });
        await verifyOwnedPayPalSubscription(db, subscriptionId || '', identity.uid);
        await refundPayPalPayment(db, paymentId, body?.amount);
        return Response.json({ ok: true });
      }

      case 'revise': {
        if (!subscriptionId) return Response.json({ error: 'No PayPal subscription linked.' }, { status: 409 });
        await verifyOwnedPayPalSubscription(db, subscriptionId, identity.uid);
        const requested = String(body?.plan || '') as PaidTier;
        if (requested !== 'plus' && requested !== 'pro') return Response.json({ error: 'Choose plus or pro.' }, { status: 400 });
        const planId = paypalConfig()?.planIds[requested];
        if (!planId) return Response.json({ error: 'Plan not configured.' }, { status: 503 });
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

      default:
        return Response.json({ error: 'Unsupported action.' }, { status: 400 });
    }
  } catch (error: any) {
    if (error instanceof PayPalError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error('Admin PayPal action failed:', error);
    return Response.json({ error: 'Action failed. Please try again.' }, { status: 502 });
  }
}
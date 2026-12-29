import { checkoutDatabase, initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import { loadPlanPricing } from '@/lib/plan-config-server';
import { checkoutDiagnostic } from '@/lib/checkout-store';
import { planTermMonths } from '@/lib/plans';
import {
  createPayPalOrder,
  reserveCheckoutAttempt,
  PayPalError,
  type PayPalOrderRecord,
} from '@/lib/paypal';

export async function OPTIONS(request: Request) {
  return preflight(request);
}
export async function POST(request: Request) {
  return withApiCors(request, await billing(request));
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
  if (identity.anonymous) return Response.json({ error: 'Sign in with a permanent account.' }, { status: 403 });
  const requested = body.plan;
  if (requested !== 'pro' && requested !== 'ultra')
    return Response.json({ error: 'Choose Pro or Ultra.' }, { status: 400 });

  let stage: 'pricing' | 'quota' | 'paypal' | 'order' = 'quota';
  try {
    const { app, db, credentialError } = initializeFirebase();
    if (credentialError)
      return Response.json({ error: 'Checkout server configuration error: invalid Firebase Admin service account or private key.' }, { status: 503 });
    const store = checkoutDatabase();
    await reserveCheckoutAttempt(store, identity.uid, requested);
    stage = 'pricing';
    const pricing = await loadPlanPricing(db, requested, app.options.projectId);
    const periodMonths = planTermMonths(requested, pricing.interval);
    const amountMinor = Math.round(pricing.finalPrice * 100);
    if (!periodMonths || !Number.isFinite(amountMinor) || amountMinor <= 0)
      return Response.json(
        { error: 'This plan is not available for checkout.' },
        { status: 400 },
      );

    if (body.price !== pricing.finalPrice || body.interval !== pricing.interval)
      return Response.json({ error: 'Plan pricing changed. Reload the page before paying.' }, { status: 409 });
    stage = 'paypal';
    const result = await createPayPalOrder({
      plan: requested,
      months: periodMonths,
      cents: amountMinor,
      uid: identity.uid,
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
    await store.collection('paypalOrders').doc(result.id).create(order);
    return Response.json({ id: result.id });
  } catch (error) {
    if (error instanceof PayPalError)
      return Response.json({ error: error.message }, { status: error.status });
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const message = error instanceof Error ? error.message : '';
    const reason =
      stage === 'paypal' ? 'The checkout server could not reach PayPal.' :
      ['7', '403'].includes(code) || /permission.denied|insufficient permissions/i.test(message) ? 'Firestore denied server access.' :
      ['16', '401'].includes(code) || /credential|invalid_grant|project id|private key|unauthenticated/i.test(message) ? 'Firebase Admin authentication failed.' :
      ['5', '404'].includes(code) ? 'The configured Firestore database was not found.' :
      'Firestore did not complete the request.';
    const diagnostic = checkoutDiagnostic(error);
    console.error('Billing request failed:', { stage, diagnostic, reason });
    const operation = { quota: 'verify checkout limits', pricing: 'load plan pricing', paypal: 'open PayPal', order: 'save the checkout order' };
    return Response.json({ stage, diagnostic, error: `Could not ${operation[stage]}. ${reason} (${diagnostic})` }, { status: stage === 'paypal' ? 502 : 503 });
  }
}

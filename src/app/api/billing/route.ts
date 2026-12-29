import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import { ACTIVE_SUBSCRIPTION_STATUSES, planTermMonths, resolveSubscriptionPlan } from '@/lib/plans';

export const OPTIONS = preflight;

export async function GET(request: Request) {
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return withApiCors(request, Response.json({ error: identity.error }, { status: identity.status }));
  const { db } = initializeFirebase();
  const current = (await db.collection('subscriptions').doc(identity.uid).get()).data() || {};
  const rawStatus = String(current.status || 'none');
  const expiry = typeof current.expiresAt === 'string' ? Date.parse(current.expiresAt) : NaN;
  const status = expiry <= Date.now() && ACTIVE_SUBSCRIPTION_STATUSES.includes(rawStatus) ? 'expired' : rawStatus;
  const plan = resolveSubscriptionPlan({ ...current, status });
  const interval = current.interval === 'month' || current.interval === 'year' ? current.interval : null;
  const payments = (
    await db.collection('payments').where('customer', '==', identity.uid).limit(20).get()
  ).docs
    .map((doc) => ({ id: doc.id, ...(doc.data() as { created?: number; [key: string]: unknown }) }))
    .sort((a, b) => Number(b.created || 0) - Number(a.created || 0))
    .slice(0, 12);
  return withApiCors(request, Response.json({
    plan, status, interval, payments,
    provider: current.provider || 'paypal',
    periodMonths: current.periodMonths ?? planTermMonths(plan, interval ?? undefined),
    orderId: current.orderId || null,
    captureId: current.captureId || null,
    created: current.created || null,
    expiresAt: current.expiresAt || null,
  }));
}

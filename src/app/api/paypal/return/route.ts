import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import { ACTIVE_SUBSCRIPTION_STATUSES } from '@/lib/plans';
import {
  applyPayPalSubscription,
  getPayPalSubscription,
  normalizePayPalStatus,
  PayPalError,
} from '@/lib/paypal';
import { siteOrigin } from '@/lib/site-url';

function destination(request: Request, result: string) {
  const base = siteOrigin() || new URL(request.url).origin;
  return Response.redirect(new URL(`/dashboard/pricing?checkout=${result}`, base), 303);
}

export async function GET(request: Request) {
  if (!(await billingEnabled())) return destination(request, 'error');
  const query = new URL(request.url).searchParams;
  const id = query.get('subscription_id') || query.get('subscriptionId') || query.get('token') || '';
  if (!id) return destination(request, 'cancelled');
  try {
    const subscription = await getPayPalSubscription(id);
    const status = normalizePayPalStatus(subscription.status);
    if (ACTIVE_SUBSCRIPTION_STATUSES.includes(status)) {
      const { db } = initializeFirebase();
      await applyPayPalSubscription(db, subscription, status);
      return destination(request, 'success');
    }
    return destination(request, status === 'canceled' ? 'cancelled' : 'pending');
  } catch (error) {
    if (error instanceof PayPalError) console.error('PayPal return failed:', error.status, error.message);
    else console.error('PayPal return failed:', error);
    return destination(request, 'error');
  }
}

import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import {
  applyPayPalSubscription,
  getPayPalSubscription,
  paypalConfig,
  recordPayPalPayment,
  PayPalError,
  verifyPayPalWebhook,
  type PayPalEvent,
} from '@/lib/paypal';

// PayPal event types that change subscription access. Each event refreshes the
// subscription from PayPal so out-of-order deliveries use its latest status.
const SUBSCRIPTION_EVENTS = new Set([
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.RE-ACTIVATED',
  'BILLING.SUBSCRIPTION.UPDATED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.EXPIRED',
]);

export async function POST(request: Request) {
  if (!(await billingEnabled()))
    return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
  try {
    const config = paypalConfig();
    if (!config)
      return Response.json({ error: 'PayPal is not configured.' }, { status: 503 });

    let event: PayPalEvent;
    try {
      event = (await request.json()) as PayPalEvent;
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!event || typeof event !== 'object' || typeof event.event_type !== 'string')
      return new Response(null, { status: 400 });

    const verified = await verifyPayPalWebhook(config, request.headers, event);
    if (!verified)
      return Response.json({ error: 'Invalid PayPal webhook signature.' }, { status: 400 });

    const resource = event.resource;
    if (!resource || typeof resource !== 'object')
      return Response.json({ ok: true, ignored: true });

    const { db } = initializeFirebase();
    if (event.event_type === 'PAYMENT.SALE.COMPLETED') {
      await recordPayPalPayment(db, resource);
    } else if (SUBSCRIPTION_EVENTS.has(event.event_type)) {
      const id = typeof resource.id === 'string' ? resource.id.trim() : '';
      if (!id) return Response.json({ ok: true, ignored: true });
      const latest = await getPayPalSubscription(id);
      // applyPayPalSubscription preserves an existing paid period for the same
      // subscription/plan and derives the term (Pro 1 month, Ultra 12 months)
      // when activation is first confirmed.
      await applyPayPalSubscription(db, latest);
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof PayPalError) {
      console.error('PayPal webhook failed:', error.status, error.message);
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error('PayPal webhook failed:', error);
    return Response.json({ error: 'PayPal webhook could not be processed.' }, { status: 502 });
  }
}

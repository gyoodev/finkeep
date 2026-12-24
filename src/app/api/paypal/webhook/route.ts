import { initializeFirebase } from '@/app/firebase-admin';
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
  if (process.env.NEXT_PUBLIC_BILLING !== 'true')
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
    // Check if subscription already has an expiry date preserved
    const existingSub = await db.collection('subscriptions').doc(resource.id).get();
    const existingExpiry = existingSub.exists ? existingSub.data()?.expiresAt : undefined;
    
    if (event.event_type === 'PAYMENT.SALE.COMPLETED') {
      await recordPayPalPayment(db, resource);
    } else if (SUBSCRIPTION_EVENTS.has(event.event_type)) {
      const id = typeof resource.id === 'string' ? resource.id.trim() : '';
      if (!id) return Response.json({ ok: true, ignored: true });
      const latest = await getPayPalSubscription(id);
      // Preserve existing expiry date if present, otherwise calculate from plan
      const expiryDate = existingExpiry || undefined;
      await applyPayPalSubscription(db, latest, undefined, expiryDate);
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

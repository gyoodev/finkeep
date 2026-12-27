import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import {
  applyPayPalOrderCapture,
  paypalCaptureFromResource,
  paypalConfig,
  PayPalError,
  verifyPayPalWebhook,
  type PayPalEvent,
} from '@/lib/paypal';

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
    if (event.event_type === 'PAYMENT.CAPTURE.COMPLETED') {
      const parsed = paypalCaptureFromResource(resource);
      if (!parsed) return Response.json({ ok: true, ignored: true });
      const order = await db.collection('paypalOrders').doc(parsed.orderId).get();
      if (!order.exists) return Response.json({ ok: true, ignored: true });
      // Idempotent with the browser return route: each order grants access once.
      await applyPayPalOrderCapture(db, parsed.orderId, parsed.capture);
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

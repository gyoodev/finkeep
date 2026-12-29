import { initializeFirebase } from '@/app/firebase-admin';
import {
  settlePayPalOrder,
  paypalCaptureFromResource,
  paypalConfig,
  PayPalError,
  verifyPayPalWebhook,
  type PayPalEvent,
} from '@/lib/paypal';

export async function POST(request: Request) {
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

    if (event.event_type === 'PAYMENT.CAPTURE.COMPLETED') {
      const parsed = paypalCaptureFromResource(resource);
      if (!parsed) return new Response(null, { status: 409 });
      await settlePayPalOrder(initializeFirebase().db, parsed.orderId, { webhookCaptureId: parsed.captureId });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof PayPalError) {
      console.error('PayPal webhook failed:', error.status, error.message);
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error('PayPal webhook failed:', error);
    return Response.json({ error: 'PayPal webhook could not be processed.' }, { status: 502 });
  }
}

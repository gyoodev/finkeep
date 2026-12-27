import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import {
  applyPayPalOrderCapture,
  capturePayPalOrder,
  extractPayPalCapture,
  getPayPalOrder,
  PayPalError,
  type PayPalCapture,
  type PayPalOrder,
  type PayPalOrderRecord,
} from '@/lib/paypal';
import { checkoutOrigin } from '@/lib/site-url';

function destination(request: Request, result: string) {
  const base = checkoutOrigin(request) || new URL(request.url).origin;
  return Response.redirect(new URL(`/dashboard/pricing?checkout=${result}`, base), 303);
}

export async function GET(request: Request) {
  if (!(await billingEnabled())) return destination(request, 'error');
  const query = new URL(request.url).searchParams;
  const orderId = (query.get('token') || query.get('orderId') || '').trim();
  if (!orderId) return destination(request, 'cancelled');
  try {
    const { db } = initializeFirebase();
    const order = (await db.collection('paypalOrders').doc(orderId).get()).data() as
      | Partial<PayPalOrderRecord>
      | undefined;
    if (!order || !order.uid) return destination(request, 'error');
    if (order.status === 'applied') return destination(request, 'success');

    let paypalOrder: PayPalOrder | null = null;
    let capture: PayPalCapture | null = null;
    let payer: PayPalOrder['payer'];
    try {
      paypalOrder = await getPayPalOrder(orderId);
      payer = paypalOrder.payer;
      const state = String(paypalOrder.status || '').toUpperCase();
      if (state === 'COMPLETED') {
        capture = extractPayPalCapture(paypalOrder);
      } else if (state === 'APPROVED') {
        paypalOrder = await capturePayPalOrder(orderId);
        payer = paypalOrder.payer ?? payer;
        capture = extractPayPalCapture(paypalOrder);
      } else if (state === 'VOIDED') {
        return destination(request, 'cancelled');
      } else {
        return destination(request, 'pending');
      }
    } catch (error) {
      // Retrying a return after the capture succeeded can surface an error
      // from PayPal; fetch the order to confirm before failing the redirect.
      if (!(error instanceof PayPalError)) throw error;
      const latest = await getPayPalOrder(orderId).catch(() => null);
      if (!latest || String(latest.status || '').toUpperCase() !== 'COMPLETED') throw error;
      paypalOrder = latest;
      payer = latest.payer;
      capture = extractPayPalCapture(latest);
    }

    if (!capture) return destination(request, 'pending');
    const status = String(capture.status || '').toUpperCase();
    if (status === 'DECLINED' || status === 'FAILED') return destination(request, 'error');
    if (status !== 'COMPLETED') return destination(request, 'pending');
    await applyPayPalOrderCapture(db, orderId, capture, payer);
    return destination(request, 'success');
  } catch (error) {
    if (error instanceof PayPalError) console.error('PayPal return failed:', error.status, error.message);
    else console.error('PayPal return failed:', error);
    return destination(request, 'error');
  }
}

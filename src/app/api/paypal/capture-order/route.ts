import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyBearerRequest } from '@/lib/server-auth';
import { PayPalError, settlePayPalOrder } from '@/lib/paypal';

export const OPTIONS = preflight;

export async function POST(request: Request) {
  const identity = await verifyBearerRequest(request);
  const fail = (error: string, status: number) => withApiCors(request, Response.json({ error }, { status }));
  if (!identity.ok) return fail(identity.error, identity.status);
  if (identity.anonymous) return fail('Sign in with a permanent account.', 403);
  const body = await request.json().catch(() => null);
  if (typeof body?.orderId !== 'string') return fail('Order ID required.', 400);
  try {
    await settlePayPalOrder(initializeFirebase().db, body.orderId, { uid: identity.uid });
    return withApiCors(request, Response.json({ success: true }));
  } catch (error) {
    if (error instanceof PayPalError) return fail(error.message, error.status);
    console.error('PayPal settlement failed:', error instanceof Error ? error.name : 'unknown');
    return fail('Payment could not be confirmed. Check PayPal activity before retrying.', 502);
  }
}

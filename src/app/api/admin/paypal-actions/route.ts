import { initializeFirebase } from '@/app/firebase-admin';
import { billingEnabled } from '@/lib/app-settings-server';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyAdminRequest } from '@/lib/server-auth';
import { PayPalError, refundPayPalPayment } from '@/lib/paypal';

export async function OPTIONS(request: Request) {
  return preflight(request);
}

export async function POST(request: Request) {
  return withApiCors(request, await action(request));
}

function notConfigured() {
  return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

async function action(request: Request) {
  if (!(await billingEnabled())) return notConfigured();
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (text(body.action) !== 'refund')
    return Response.json({ error: 'Unsupported action.' }, { status: 400 });
  const paymentId = text(body.paymentId);
  if (!paymentId) return Response.json({ error: 'paymentId is required.' }, { status: 400 });
  const amount = typeof body.amount === 'number' ? body.amount : undefined;

  try {
    const { db } = initializeFirebase();
    await refundPayPalPayment(db, paymentId, amount);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof PayPalError)
      return Response.json({ error: error.message }, { status: error.status });
    console.error('Admin PayPal action failed:', error);
    return Response.json({ error: 'Action failed. Please try again.' }, { status: 502 });
  }
}

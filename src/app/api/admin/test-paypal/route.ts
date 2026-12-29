import { verifyAdminRequest } from '@/lib/server-auth';
import { testPayPalConnection } from '@/lib/paypal';
import { preflight, withApiCors } from '@/lib/cors';

export const OPTIONS = preflight;

export async function POST(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) return withApiCors(request, Response.json({ error: admin.error }, { status: admin.status }));
  try {
    const environment = await testPayPalConnection();
    return withApiCors(request, Response.json({ success: true, environment }));
  } catch {
    return withApiCors(request, Response.json({ error: 'PayPal connection failed. Check the credentials and environment.' }, { status: 503 }));
  }
}

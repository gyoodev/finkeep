import { paypalConfig } from '@/lib/paypal';
import { preflight, withApiCors } from '@/lib/cors';

export const OPTIONS = preflight;

export function GET(request: Request) {
  try {
    const config = paypalConfig();
    if (config) {
      const { clientId, environment } = config;
      return withApiCors(request, Response.json({ clientId, environment, currency: 'USD' }, {
        headers: { 'Cache-Control': 'no-store' },
      }));
    }
  } catch {
    console.error('Invalid PayPal configuration.');
  }
  return withApiCors(request, Response.json({ error: 'PayPal is not configured.' }, { status: 503 }));
}

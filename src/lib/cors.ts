// The native apps load bundled assets from a local WebView origin and call the hosted API.
// Only explicitly configured origins receive CORS headers. No cookies or wildcard origins are used.
function allowed(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return null;
  const configured = [process.env.MOBILE_ORIGINS, process.env.MOBILE_ORIGIN]
    .flatMap((value) => (value || '').split(','))
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const safe = /^https:\/\/[^/\s]+$/.test(origin) || origin === 'capacitor://localhost';
  return safe && configured.includes(origin) ? origin : null;
}

export function preflight(request: Request) {
  const origin = allowed(request);
  return new Response(null, {
    status: 204,
    headers: {
      ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
    },
  });
}

export function withApiCors(request: Request, response: Response) {
  const origin = allowed(request);
  if (origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.append('Vary', 'Origin');
  }
  return response;
}

function validOrigin(raw?: string | null) {
  const value = raw?.trim().replace(/\/+$/, '');
  if (!value) return null;
  try {
    const url = new URL(value);
    const local =
      url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' || local ? url.origin : null;
  } catch {
    return null;
  }
}

/** Canonical HTTPS site origin used for hosted checkout redirects. */
export function siteOrigin() {
  return validOrigin(process.env.SITE_URL);
}

/** Request origin used when SITE_URL is unset (for example local development). */
export function requestOrigin(request: Request) {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedHost) {
    const origin = validOrigin(`${forwardedProto || 'https'}://${forwardedHost}`);
    if (origin) return origin;
  }
  try {
    return validOrigin(new URL(request.url).origin);
  } catch {
    return null;
  }
}

/** Canonical origin when configured, otherwise the current request origin. */
export function checkoutOrigin(request: Request) {
  return siteOrigin() || requestOrigin(request);
}

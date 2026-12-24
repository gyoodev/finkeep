/** Canonical HTTPS site origin used for hosted checkout redirects. */
export function siteOrigin() {
  const raw = process.env.SITE_URL?.trim().replace(/\/+$/, '');
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const local =
      url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' || local ? url.origin : null;
  } catch {
    return null;
  }
}

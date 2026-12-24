// Firestore timestamps, ISO dates and billing epoch seconds all appear in the admin panel.
export function timestamp(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value * 1000;
  if (typeof value === 'string') return Date.parse(value.length === 10 ? `${value}T00:00:00` : value) || 0;
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function')
    return Number(value.toMillis()) || 0;
  return 0;
}
export function when(value: unknown) {
  const ms = timestamp(value);
  return ms ? new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}
export function money(value: number, code: string, minor = false) {
  if (!Number.isFinite(value)) return '—';
  try {
    const format = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      currencyDisplay: 'code',
    });
    // Payment amounts preserve a two-decimal wire format for ISK and UGX.
    const decimals = ['ISK', 'UGX'].includes(code.toUpperCase())
      ? 2
      : (format.resolvedOptions().maximumFractionDigits ?? 2);
    return format.format(value / (minor ? 10 ** decimals : 1));
  } catch {
    return `${value.toLocaleString()} ${minor ? 'minor units · ' : ''}${code || 'currency unknown'}`;
  }
}

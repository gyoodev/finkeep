/** Client-safe PayPal auto-payments page URL (no server-only imports). */
export function paypalManagementUrl() {
  const environment = (
    process.env.NEXT_PUBLIC_PAYPAL_ENV ||
    process.env.PAYPAL_ENV ||
    ''
  )
    .trim()
    .toLowerCase();
  return environment === 'live'
    ? 'https://www.paypal.com/myaccount/autopay/'
    : 'https://www.sandbox.paypal.com/myaccount/autopay/';
}

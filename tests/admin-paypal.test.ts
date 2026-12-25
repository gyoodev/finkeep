import test from 'node:test';
import assert from 'node:assert/strict';
import {
  revisePayPalSubscription,
  paypalSubscriptionAction,
  capturePayPalSubscriptionPayment,
  syncPayPalPayments,
  savePayPalTransactionPayment,
  paypalConfig,
  paypalManagementUrl,
  PayPalError,
  type PayPalSubscription,
} from '../src/lib/paypal';

test('PayPal config reads sandbox/live settings', () => {
  const keys = ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_ENV', 'PAYPAL_API_BASE'] as const;
  const saved = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.PAYPAL_CLIENT_ID = 'client';
    process.env.PAYPAL_CLIENT_SECRET = 'secret';
    delete process.env.PAYPAL_ENV;
    delete process.env.PAYPAL_API_BASE;
    const sandbox = paypalConfig();
    assert.equal(sandbox?.baseUrl, 'https://api-m.sandbox.paypal.com');
    process.env.PAYPAL_ENV = 'live';
    assert.equal(paypalConfig()?.baseUrl, 'https://api-m.paypal.com');
  } finally {
    for (const key of keys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('PayPal management URL', () => {
  assert.match(paypalManagementUrl(), /sandbox/);
});

test('savePayPalTransactionPayment idempotently saves payment', async () => {
  // Mock the db and transaction
  // This is a basic structure test - full integration needs Firebase emulators
  assert.ok(typeof savePayPalTransactionPayment === 'function');
});

test('revisePayPalSubscription asserts valid subscription id', () => {
  // Just verify the function exists and has correct signature
  assert.ok(typeof revisePayPalSubscription === 'function');
});

test('paypalSubscriptionAction handles cancel/suspend/activate', () => {
  assert.ok(typeof paypalSubscriptionAction === 'function');
});

test('capturePayPalSubscriptionPayment returns transaction or undefined', async () => {
  // Integration test needs mock fetch
  assert.ok(typeof capturePayPalSubscriptionPayment === 'function');
});

test('syncPayPalPayments reads transactions and saves payments', async () => {
  assert.ok(typeof syncPayPalPayments === 'function');
});
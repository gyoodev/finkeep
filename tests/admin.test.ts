import test from 'node:test';
import assert from 'node:assert/strict';
import { money, timestamp, when } from '../src/lib/admin-format';

test('Firestore, billing timestamps and ISO dates sort on one timeline', () => {
  const ms = Date.UTC(2026, 1, 1);
  assert.equal(timestamp({ toMillis: () => ms }), ms);
  assert.equal(timestamp(ms / 1000), ms);
  assert.equal(timestamp(new Date(ms).toISOString()), ms);
  assert.equal(when(null), '—');
  assert.equal(when('bad date'), '—');
});
test('Payment currency units are converted once and match ledger units', () => {
  for (const [code, amount, major] of [
    ['usd', 1299, 12.99],
    ['JPY', 1200, 1200],
    ['KWD', 1200, 1.2],
    ['ISK', 1200, 12],
  ] as const) {
    assert.equal(
      money(amount, code, true),
      new Intl.NumberFormat(undefined, { style: 'currency', currency: code, currencyDisplay: 'code' }).format(
        major,
      ),
    );
    assert.equal(money(amount, code, true), money(major, code));
  }
  assert.match(money(30, ''), /currency unknown/);
  assert.equal(money(NaN, 'USD'), '—');
});

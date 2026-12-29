import test from 'node:test';
import assert from 'node:assert/strict';
import { cashRunway, growthProjection } from '../src/lib/ultra-planning';

test('runway accounts for a one-time cost, income and the target horizon', () => {
  const result = cashRunway(5000, 1500, 500, 500, 6);
  assert.equal(result.coverage, 4.5);
  assert.equal(result.gap, 1500);
  assert.equal(result.balance(3), 1500);
  assert.equal(cashRunway(500, 800, 900, 0, 3).coverage, Infinity);
  assert.equal(cashRunway(500, 800, 900, 600, 3).gap, 100);
});

test('investment growth distinguishes capital, returns and purchasing power', () => {
  const flat = growthProjection(100, 25, 0, 0, 2);
  assert.deepEqual(flat[1], { year: 2, invested: 700, balance: 700, gain: 0, real: 700 });
  const [growth] = growthProjection(1000, 0, 10, 10, 1);
  assert.ok(Math.abs(growth.gain - 100) < 1e-8);
  assert.ok(Math.abs(growth.real - 1000) < 1e-8);
  assert.ok(growthProjection(1000, 25, -5, 0, 5)[4].gain < 0);
});

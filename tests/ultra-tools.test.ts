import test from 'node:test';
import assert from 'node:assert/strict';
import { groups, navigationAccess, plan } from '../src/components/main-nav';
import { ultraViews } from '../src/lib/ultra-catalog';
import {
  annuityPayment,
  holdings,
  mortgageSchedule,
  reachGoal,
  unusualExpenses,
} from '../src/lib/ultra-models';
import { fileExtension, householdUpdate, requestSchema } from '../src/lib/ultra-records';
import { REQUIRED_PLAN_FOR_FLOW } from '../src/lib/plans';
import type { Transaction } from '../src/lib/types';

test('all 22 additional tools require Ultra and advanced AI is server gated', () => {
  assert.equal(ultraViews.length, 22);
  assert.equal(REQUIRED_PLAN_FOR_FLOW.advancedAI, 'ultra');
  for (const view of ultraViews) {
    const links = groups['Ultra tools'].filter((i) => i.href === plan(view));
    assert.equal(links.length, 1);
    for (const tier of ['free', 'pro'] as const)
      assert.equal(navigationAccess(links[0], tier).required, 'ultra');
    assert.equal(navigationAccess(links[0], 'ultra').href, plan(view));
  }
});

test('mortgage schedules handle zero interest, early payoff and outstanding balances', () => {
  assert.deepEqual(mortgageSchedule(12000, 0, 1, 1000), {
    payment: 1000,
    interest: 0,
    balance: 0,
    months: 6,
  });
  assert.equal(mortgageSchedule(12000, 0, 1, 0, 4).balance, 8000);
  const normal = mortgageSchedule(200000, 5, 30);
  assert.ok(Math.abs(normal.payment - 1073.64) < 0.01);
  assert.ok(mortgageSchedule(200000, 5, 30, 200).interest < normal.interest);
});

test('milestones and retirement cover unreachable targets and zero real returns', () => {
  assert.equal(reachGoal(100, 0, 0, 100), 0);
  assert.equal(reachGoal(100, 10, 0, 200), 10);
  assert.equal(reachGoal(100, 0, 10, 110), 12);
  assert.equal(reachGoal(0, 0, 10, 100), null);
  assert.equal(annuityPayment(120000, 0, 10), 1000);
});

test('portfolio groups lots and excludes future buys; anomalies use earlier records', () => {
  const lot = {
    purchaseDate: '2026-01-01',
    symbol: 'ABC',
    quantity: 1,
    purchasePrice: 10,
    type: 'stock' as const,
    name: 'A',
    userId: 'owner',
    id: 'a',
  };
  const rows = holdings(
    [lot, lot, { ...lot, purchaseDate: '2027-01-01' }, { ...lot, symbol: 'XYZ' }],
    '2026-12-01',
    { ABC: 25 },
  );
  assert.deepEqual(
    rows.map((r) => r.value),
    [50, 10],
  );
  const expenses = [10, 10, 11, 45, 45].map(
    (amount, i) =>
      ({
        id: String(i),
        amount,
        type: 'Expense',
        description: 'shop',
        date: i < 3 ? `2026-01-0${i + 1}` : '2026-02-01',
      }) as Transaction,
  );
  assert.equal(unusualExpenses(expenses, '2026-02').length, 2);
});

test('only the invited member can accept, and snapshots are limited to the caller’s side', () => {
  const house = { id: 'a'.repeat(20), owner: 'one', guest: 'two', accepted: false };
  const accept = { action: 'accept' as const, id: house.id };
  const publish = requestSchema.parse({
    action: 'publish',
    id: house.id,
    snapshot: { income: 10, expenses: 2, month: '2026-10', currency: 'USD', secret: 'ignored' },
  });
  assert.equal(householdUpdate(house, 'one', accept), null);
  assert.equal(householdUpdate(house, 'two', publish), null);
  assert.equal(householdUpdate(house, 'other', { action: 'leave', id: house.id }), null);
  assert.deepEqual(householdUpdate(house, 'two', accept), { accepted: true });
  house.accepted = true;
  assert.deepEqual(householdUpdate(house, 'two', publish), {
    guestTotals: { income: 10, expenses: 2, month: '2026-10', currency: 'USD' },
  });
  assert.equal(householdUpdate(house, 'other', publish), null);
  assert.equal(householdUpdate(house, 'one', { action: 'leave', id: house.id }), 'delete');
});

test('vault rejects invalid IDs, unknown file signatures and oversized payloads', () => {
  assert.equal(requestSchema.safeParse({ action: 'download', id: '../test' }).success, false);
  assert.equal(
    requestSchema.safeParse({ action: 'upload', label: 'doc', data: 'a'.repeat(960000) }).success,
    false,
  );
  assert.equal(fileExtension(Buffer.from('<html>bad</html>')), null);
  assert.equal(fileExtension(Buffer.from('%PDF-1.6')), 'pdf');
});

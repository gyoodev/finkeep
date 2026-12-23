import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, schedule, type Item } from '../src/lib/finance';
import type { Transaction } from '../src/lib/types';
const account: Item = {
  id: 'a',
  kind: 'accounts',
  name: 'Wallet',
  amount: 100,
  progress: 0,
  currency: 'EUR',
  rate: 2,
  date: '2026-01-31',
  type: 'Expense',
  cycle: 'Monthly',
  from: '',
  to: '',
  category: 'Other',
};
const bill: Item = { ...account, kind: 'recurring', id: 'bill', amount: 10 };
const expense: Transaction = {
  id: '1',
  date: '2026-02-01',
  description: 'Food',
  amount: 15,
  type: 'Expense',
  paymentMethod: 'Cash',
  category: 'Food',
  userId: 'test',
};
const run = (items: Item[], rows: Transaction[]) =>
  analyze(items, rows, [], [], '2026-02', new Date(2026, 1, 14, 9));
test('calendar periods exclude future entries and retain old cash', () => {
  const rows = [expense, { ...expense, date: '2026-02-15' }, { ...expense, date: '2026-01-31' }];
  const result = run([], rows);
  assert.equal(result.stats.expenses, 15);
  assert.equal(result.previous.expenses, 15);
  assert.equal(result.cash, -30);
  assert.equal(result.forecast(30), -45);
  assert.equal(rows[0], expense);
});
test('monthly schedules recover after February and skip recorded bills', () => {
  const events = schedule([bill], [], '2026-01-01', '2026-03-31');
  assert.deepEqual(
    events.map((i) => i.date),
    ['2026-01-31', '2026-02-28', '2026-03-31'],
  );
  const result = run([bill, account], [{ ...expense, recurringId: 'bill', date: '2026-02-28' }]);
  assert.equal(result.forecast(30), 185);
});
test('transfers conserve base currency and goals reserve cash without creating assets', () => {
  const result = run(
    [
      account,
      { ...account, id: 'b', currency: 'USD', rate: 1 },
      { ...account, id: 't', kind: 'transfers', from: 'a', to: 'b', amount: 30 },
      { ...account, id: 'g', kind: 'goals', progress: 60 },
    ],
    [],
  );
  assert.equal(result.balance('a'), 170);
  assert.equal(result.balance('b'), 130);
  assert.equal(result.worth, 300);
  assert.equal(result.safe, 8);
});
test('loan payments reduce principal by the entered portion only', () => {
  const result = run(
    [account, { ...account, id: 'd', kind: 'debts' }],
    [{ ...expense, debtId: 'd', principal: 10 }],
  );
  assert.equal(result.liabilities, 90);
  assert.equal(result.worth, 95);
});
test('payday horizon reserves bills and excludes the salary itself', () => {
  const result = run(
    [
      account,
      { ...bill, date: '2026-02-17' },
      { ...bill, id: 'pay', type: 'Income', category: 'Salary', date: '2026-02-24', amount: 1000 },
    ],
    [],
  );
  assert.equal(result.days, 10);
  assert.equal(result.safe, 19);
  assert.equal(result.forecast(30), 1190);
});

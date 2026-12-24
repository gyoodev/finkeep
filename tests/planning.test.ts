import test from 'node:test';
import assert from 'node:assert/strict';
import type { Item } from '../src/lib/finance';
import {
  buildGoalRoadmap,
  buildPayoffPlan,
  buildPortfolioXray,
  buildSpendingTrends,
  compareDebtStrategies,
  suggestedDebtPayment,
  type DebtAccount,
} from '../src/lib/planning';
import type { Investment, Transaction } from '../src/lib/types';

const goalBase: Item = {
  id: 'goal',
  kind: 'goals',
  name: 'Emergency fund',
  amount: 1200,
  progress: 300,
  date: '2026-07-01',
  rate: 1,
  currency: 'USD',
  type: 'Expense',
  cycle: 'Once',
  from: '',
  to: '',
  category: 'Savings',
};

test('goal roadmap computes required monthly saving and overdue goals', () => {
  const roadmap = buildGoalRoadmap(
    [
      goalBase,
      { ...goalBase, id: 'late', name: 'Late goal', date: '2025-12-01' },
      { ...goalBase, id: 'done', name: 'Done goal', progress: 1200, date: '2025-01-01' },
    ],
    '2026-01-01',
  );
  const active = roadmap.find((goal) => goal.id === 'goal')!;
  const overdue = roadmap.find((goal) => goal.id === 'late')!;
  const complete = roadmap.find((goal) => goal.id === 'done')!;
  assert.equal(roadmap.at(-1)?.id, 'done');
  assert.equal(active.remaining, 900);
  assert.equal(active.monthsLeft, 6);
  assert.equal(Math.round(active.requiredMonthly || 0), 150);
  assert.equal(active.overdue, false);
  assert.equal(overdue.overdue, true);
  assert.equal(overdue.requiredMonthly, null);
  assert.equal(complete.remaining, 0);
  assert.equal(complete.requiredMonthly, 0);
  assert.equal(complete.progress, 100);
});

test('spending deep dive ranks month-over-month category changes', () => {
  const current = [
    { type: 'Expense', category: 'Food', amount: 120 },
    { type: 'Expense', category: 'Rent', amount: 1000 },
    { type: 'Income', category: 'Salary', amount: 3000 },
  ] as Pick<Transaction, 'type' | 'category' | 'amount'>[];
  const previous = [
    { type: 'Expense', category: 'Food', amount: 100 },
    { type: 'Expense', category: 'Travel', amount: 50 },
  ] as Pick<Transaction, 'type' | 'category' | 'amount'>[];
  const trends = buildSpendingTrends(current, previous);
  assert.deepEqual(
    trends.map((row) => row.category),
    ['Rent', 'Food', 'Travel'],
  );
  assert.deepEqual(trends[1], {
    category: 'Food',
    current: 120,
    previous: 100,
    change: 20,
    percent: 20,
  });
  assert.equal(trends[0].percent, null);
  assert.equal(trends[2].current, 0);
  assert.equal(trends[2].percent, -100);
});

test('portfolio x-ray reports allocation, concentration and quote coverage', () => {
  const holdings: Investment[] = [
    {
      id: '1',
      userId: 'u',
      type: 'stock',
      symbol: 'AAPL',
      name: 'Apple',
      quantity: 2,
      purchasePrice: 100,
      purchaseDate: '2025-01-01',
    },
    {
      id: '2',
      userId: 'u',
      type: 'crypto',
      symbol: 'BTC',
      name: 'Bitcoin',
      quantity: 1,
      purchasePrice: 500,
      purchaseDate: '2025-01-01',
    },
    {
      id: '3',
      userId: 'u',
      type: 'metal',
      symbol: 'XAU',
      name: 'Gold',
      quantity: 1,
      purchasePrice: 2000,
      purchaseDate: '2025-01-01',
    },
    {
      id: '4',
      userId: 'u',
      type: 'stock',
      symbol: 'FUT',
      name: 'Future buy',
      quantity: 10,
      purchasePrice: 100,
      purchaseDate: '2027-01-01',
    },
  ];
  const xray = buildPortfolioXray(holdings, { AAPL: 150, BTC: 400 }, '2026-01-01');
  assert.equal(xray.totalCost, 2700);
  assert.equal(xray.quotedCost, 700);
  assert.equal(xray.referenceValue, null);
  assert.ok(Math.abs(xray.quoteCoverage - 700 / 2700) < 1e-9);
  assert.equal(xray.topHolding?.symbol, 'XAU');
  assert.ok(xray.allocations.find((row) => row.type === 'stock')?.referenceValue === 300);
  assert.ok(xray.allocations.find((row) => row.type === 'metal')?.referenceValue === null);
  assert.deepEqual(xray.unpricedSymbols, ['XAU']);
});

test('debt optimizer compares avalanche and snowball payoff plans', () => {
  const debts: DebtAccount[] = [
    { id: 'a', name: 'Card', balance: 1000, apr: 20 },
    { id: 'b', name: 'Loan', balance: 500, apr: 5 },
  ];
  const { avalanche, snowball } = compareDebtStrategies(debts, 200);
  assert.equal(avalanche.feasible, true);
  assert.equal(snowball.feasible, true);
  assert.deepEqual(avalanche.order, ['Card', 'Loan']);
  assert.deepEqual(snowball.order, ['Loan', 'Card']);
  assert.ok(avalanche.totalInterest < snowball.totalInterest);
  assert.ok(Math.abs(avalanche.totalPaid - (1500 + avalanche.totalInterest)) < 0.05);
  assert.ok(Math.abs(snowball.totalPaid - (1500 + snowball.totalInterest)) < 0.05);
  assert.equal(suggestedDebtPayment(debts), 30);

  const impossible = buildPayoffPlan(debts, 1, 'avalanche');
  assert.equal(impossible.feasible, false);
  assert.equal(impossible.months, 0);
  assert.ok(impossible.reason);

  const clear = buildPayoffPlan([], 100, 'snowball');
  assert.equal(clear.feasible, true);
  assert.equal(clear.months, 0);
});

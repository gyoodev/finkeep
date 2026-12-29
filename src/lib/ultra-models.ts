import type { Investment, Transaction } from './types';
import { dateKey } from './finance';

export function mortgageSchedule(
  principal: number,
  apr: number,
  years: number,
  extra = 0,
  horizon = years * 12,
) {
  const rate = apr / 1200;
  const payment = rate
    ? (principal * rate) / -Math.expm1(-years * 12 * Math.log1p(rate))
    : principal / (years * 12);
  let balance = principal,
    interest = 0,
    months = 0;
  while (balance > 0.000001 && months < Math.min(horizon, years * 12)) {
    const charge = balance * rate;
    interest += charge;
    balance = Math.max(0, balance + charge - payment - extra);
    months++;
  }
  return { payment, interest, balance, months };
}

export function reachGoal(start: number, monthly: number, annual: number, target: number) {
  const factor = (1 + annual / 100) ** (1 / 12);
  let balance = start;
  for (let months = 0; months <= 1200; months++) {
    if (balance >= target - 1e-7) return months;
    balance = balance * factor + monthly;
  }
  return null;
}

export function annuityPayment(principal: number, annual: number, years: number) {
  const r = Math.expm1(Math.log1p(annual / 100) / 12);
  return r ? (principal * r) / -Math.expm1(-years * 12 * Math.log1p(r)) : principal / (years * 12);
}

export function holdings(
  investments: Investment[],
  today: string,
  prices: Record<string, number | undefined>,
) {
  const grouped = new Map<string, { symbol: string; value: number; units: number; quoted: boolean }>();
  for (const i of investments) {
    if (dateKey(i.purchaseDate) > today || !(i.quantity > 0)) continue;
    const quote = prices[i.symbol];
    const quoted = typeof quote === 'number' && quote > 0;
    const row = grouped.get(i.symbol) ?? { symbol: i.symbol, value: 0, units: 0, quoted };
    row.units += i.quantity;
    row.value += i.quantity * (quoted ? quote : i.purchasePrice);
    grouped.set(i.symbol, row);
  }
  return [...grouped.values()].sort((a, b) => b.value - a.value);
}

export function unusualExpenses(posted: Transaction[], month: string) {
  const seen = new Set<string>();
  const history = new Map<string, number[]>();
  const flags: { row: Transaction; reason: string }[] = [];
  for (const row of [...posted].sort((a, b) => dateKey(a.date).localeCompare(dateKey(b.date)))) {
    if (row.type !== 'Expense') continue;
    const key = row.description.trim().toLowerCase();
    const fingerprint = JSON.stringify([key, dateKey(row.date), row.amount, row.accountId]);
    const previous = history.get(key) ?? [];
    if (dateKey(row.date).startsWith(month)) {
      if (seen.has(fingerprint)) flags.push({ row, reason: 'Possible same-day duplicate' });
      else if (
        previous.length >= 3 &&
        row.amount > 2 * [...previous].sort((a, b) => a - b)[Math.floor(previous.length / 2)]
      )
        flags.push({ row, reason: 'Over twice the usual merchant amount' });
    }
    previous.push(row.amount);
    history.set(key, previous.slice(-12));
    seen.add(fingerprint);
  }
  return flags;
}

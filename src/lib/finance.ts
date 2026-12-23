import { addDays, addMonths, differenceInCalendarDays, format, parseISO, subMonths } from 'date-fns';
import type { Budget, Investment, Transaction } from './types';

export type Kind =
  'accounts' | 'goals' | 'recurring' | 'debts' | 'transfers' | 'splits' | 'watchlist' | 'snapshots';
export interface Item {
  id: string;
  kind: Kind;
  name: string;
  amount: number;
  date: string;
  progress: number;
  rate: number;
  currency: string;
  from: string;
  to: string;
  cycle: 'Monthly' | 'Weekly' | 'Yearly' | 'Once';
  type: Transaction['type'];
  category: string;
}
export const day = (date: Date) => format(date, 'yyyy-MM-dd');
export const dateKey = (value: string) => {
  if (typeof value !== 'string') return 'invalid';
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return value;
  const parsed = parseISO(value);
  return Number.isFinite(+parsed) ? day(parsed) : 'invalid';
};
export const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((a, t) => a + value(t), 0);
export const signed = (t: Pick<Transaction, 'type' | 'amount'>) =>
  t.type === 'Income' ? t.amount : -t.amount;
export function totals(rows: Transaction[]) {
  const income = sum(rows, (t) => (t.type === 'Income' ? t.amount : 0));
  const expenses = sum(rows, (t) => (t.type === 'Expense' ? t.amount : 0));
  return { income, expenses, net: income - expenses };
}

// Anchor each occurrence to the original day, including Jan 31 → Feb 28 → Mar 31.
export function schedule(items: Item[], transactions: Transaction[], start: string, end: string) {
  const paid = new Set(transactions.map((t) => `${t.recurringId}:${dateKey(t.date)}`));
  const events: Item[] = [];
  for (const item of items.filter((i) => i.kind === 'recurring')) {
    const anchor = parseISO(item.date);
    if (!Number.isFinite(+anchor)) continue;
    for (let n = 0; n < 6000; n++) {
      const date = day(
        item.cycle === 'Weekly'
          ? addDays(anchor, 7 * n)
          : addMonths(anchor, n * (item.cycle === 'Yearly' ? 12 : 1)),
      );
      if (date > end) break;
      if (date >= start && !paid.has(`${item.id}:${date}`)) events.push({ ...item, date });
      if (item.cycle === 'Once') break;
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

export function analyze(
  items: Item[],
  transactions: Transaction[],
  investments: Investment[],
  budgets: Budget[],
  month: string,
  now = new Date(),
) {
  const today = day(now),
    current = today.slice(0, 7);
  const posted = transactions
    .filter((t) => dateKey(t.date) <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = posted.filter((t) => dateKey(t.date).startsWith(month));
  const previousMonth = format(subMonths(parseISO(month + '-01'), 1), 'yyyy-MM');
  const previous = totals(posted.filter((t) => dateKey(t.date).startsWith(previousMonth)));
  const stats = totals(rows);
  const of = (kind: Kind) => items.filter((i) => i.kind === kind);
  const accounts = of('accounts'),
    goals = of('goals'),
    debts = of('debts');
  const transfers = of('transfers').filter((t) => t.date <= today);
  const balance = (id: string) =>
    sum(
      posted.filter((t) => (t.accountId || '') === id),
      signed,
    ) +
    sum(transfers, (t) => (t.to === id ? t.amount : t.from === id ? -t.amount : 0)) +
    sum(
      accounts.filter((i) => i.id === id),
      (i) => i.amount * i.rate,
    );
  const cash = sum(accounts, (i) => i.amount * i.rate) + totals(posted).net;
  const remaining = (i: Item) =>
    Math.max(
      0,
      i.amount -
        i.progress -
        sum(
          posted.filter((t) => t.debtId === i.id),
          (t) => t.principal || 0,
        ),
    );
  const liabilities = sum(debts, remaining);
  const cost = sum(
    investments.filter((i) => dateKey(i.purchaseDate) <= today),
    (i) => i.quantity * i.purchasePrice,
  );
  const worth = cash + cost - liabilities;
  const reserved = sum(goals, (i) => i.progress);
  const upcoming = schedule(items, transactions, today, day(addDays(now, 90)));
  const planned = transactions
    .filter((t) => dateKey(t.date) > today && dateKey(t.date) !== 'invalid')
    .map((t) => ({ ...t, date: dateKey(t.date) }));
  const future = [...upcoming, ...planned];
  const horizon =
    future
      .filter((i) => i.type === 'Income' && i.category === 'Salary' && i.date > today)
      .map((i) => i.date)
      .sort()[0] || day(addDays(now, 30));
  const days = differenceInCalendarDays(parseISO(horizon), now);
  const safe =
    Math.max(
      0,
      cash -
        reserved -
        sum(
          future.filter((i) => i.date < horizon && i.type === 'Expense'),
          (i) => i.amount,
        ),
    ) / days;
  const forecast = (n: number) =>
    cash +
    sum(
      future.filter((i) => i.date <= day(addDays(now, n))),
      signed,
    );
  const spending = (period: string) =>
    budgets
      .filter((b) => !b.isCompleted)
      .map((b) => ({
        ...b,
        spent: sum(
          posted.filter(
            (t) => dateKey(t.date).startsWith(period) && t.category === b.category && t.type === 'Expense',
          ),
          (t) => t.amount,
        ),
      }));
  const live = spending(current);
  const alerts = live
    .filter((b) => b.allocated > 0 && b.spent >= 0.8 * b.allocated)
    .map((b) => `${b.category}: ${Math.round((b.spent / b.allocated) * 100)}% of budget used`);
  for (const i of upcoming.filter((i) => i.date <= day(addDays(now, 7))))
    alerts.push(`${i.name} due ${i.date}`);
  const groups = new Map<string, Transaction[]>();
  const seen = new Set<string>();
  for (const t of posted.filter((t) => t.type === 'Expense')) {
    const key = t.description.trim().toLowerCase();
    const group = groups.get(key) || [];
    const fingerprint = JSON.stringify([key, t.amount, dateKey(t.date)]);
    if (seen.has(fingerprint) && dateKey(t.date).startsWith(current))
      alerts.push(`Possible duplicate: ${t.description} on ${dateKey(t.date)}`);
    seen.add(fingerprint);
    group.push(t);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const [latest, ...history] = group;
    if (
      history.length >= 3 &&
      dateKey(latest.date).startsWith(current) &&
      latest.amount > (3 * sum(history, (t) => t.amount)) / history.length
    )
      alerts.push(`Unusually large expense: ${latest.description} on ${dateKey(latest.date)}`);
  }
  const suggestions = [...groups.values()]
    .filter(
      (g) =>
        g.length >= 2 &&
        g[0].amount === g[1].amount &&
        [7, 28, 29, 30, 31].includes(differenceInCalendarDays(parseISO(g[0].date), parseISO(g[1].date))) &&
        !of('recurring').some((i) => i.name.toLowerCase() === g[0].description.toLowerCase()),
    )
    .map((g) => g[0]);
  const weekly = totals(posted.filter((t) => dateKey(t.date) >= day(addDays(now, -6))));
  const average = previous.expenses || stats.expenses;
  const ratio = stats.income ? stats.net / stats.income : 0;
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const score = stats.income
    ? Math.round(
        40 * clamp(ratio / 0.2) +
          30 * clamp(cash / (3 * (average || stats.income))) +
          30 * clamp(1 - liabilities / (12 * stats.income)),
      )
    : null;
  return {
    today,
    current,
    posted,
    rows,
    stats,
    previous,
    of,
    accounts,
    goals,
    debts,
    balance,
    cash,
    remaining,
    liabilities,
    cost,
    worth,
    reserved,
    upcoming,
    days,
    safe,
    forecast,
    spending,
    alerts,
    suggestions,
    weekly,
    score,
    ratio,
  };
}

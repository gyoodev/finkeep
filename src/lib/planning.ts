import { differenceInCalendarDays, parseISO } from 'date-fns';
import { dateKey, type Item } from './finance';
import type { Investment, Transaction } from './types';

/* -------------------------------------------------------------------------- */
/*  Goal Roadmap (Plus)                                                       */
/* -------------------------------------------------------------------------- */

export type GoalMilestone = {
  id: string;
  name: string;
  target: number;
  saved: number;
  remaining: number;
  targetDate: string;
  monthsLeft: number | null;
  requiredMonthly: number | null;
  progress: number;
  overdue: boolean;
};

export function buildGoalRoadmap(goals: Item[], today: string): GoalMilestone[] {
  const now = parseISO(today);
  return goals
    .map((goal) => {
      const saved = Math.max(0, goal.progress);
      const target = Math.max(0, goal.amount);
      const remaining = Math.max(0, target - saved);
      const targetDate = parseISO(goal.date);
      const days =
        Number.isFinite(+now) && Number.isFinite(+targetDate)
          ? differenceInCalendarDays(targetDate, now)
          : NaN;
      const overdue = remaining > 0 && Number.isFinite(days) && days < 0;
      const monthsLeft =
        remaining === 0
          ? 0
          : Number.isFinite(days) && days >= 0
            ? Math.max(1, Math.ceil(days / 30.44))
            : null;
      const requiredMonthly =
        remaining === 0 ? 0 : monthsLeft ? remaining / monthsLeft : null;
      return {
        id: goal.id,
        name: goal.name,
        target,
        saved,
        remaining,
        targetDate: goal.date,
        monthsLeft,
        requiredMonthly,
        progress: target > 0 ? Math.min(100, Math.max(0, (saved / target) * 100)) : 100,
        overdue,
      };
    })
    .sort((a, b) => {
      if (a.remaining === 0 && b.remaining !== 0) return 1;
      if (a.remaining !== 0 && b.remaining === 0) return -1;
      return (a.targetDate || '').localeCompare(b.targetDate || '');
    });
}

/* -------------------------------------------------------------------------- */
/*  Spending Deep Dive (Plus)                                                 */
/* -------------------------------------------------------------------------- */

type ExpenseLike = Pick<Transaction, 'type' | 'category' | 'amount'>;

export type SpendingTrend = {
  category: string;
  current: number;
  previous: number;
  change: number;
  percent: number | null;
};

function categoryTotals(rows: ExpenseLike[]) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    if (row.type !== 'Expense') continue;
    const category = row.category?.trim() || 'Other';
    totals.set(category, (totals.get(category) || 0) + row.amount);
  }
  return totals;
}

export function buildSpendingTrends(
  currentRows: ExpenseLike[],
  previousRows: ExpenseLike[],
): SpendingTrend[] {
  const current = categoryTotals(currentRows);
  const previous = categoryTotals(previousRows);
  const categories = new Set([...current.keys(), ...previous.keys()]);
  return [...categories]
    .map((category) => {
      const now = current.get(category) || 0;
      const before = previous.get(category) || 0;
      return {
        category,
        current: now,
        previous: before,
        change: now - before,
        percent: before > 0 ? ((now - before) / before) * 100 : null,
      };
    })
    .sort(
      (a, b) =>
        b.current - a.current ||
        b.previous - a.previous ||
        a.category.localeCompare(b.category),
    );
}

/* -------------------------------------------------------------------------- */
/*  Portfolio X-ray (Pro)                                                     */
/* -------------------------------------------------------------------------- */

export type XrayHolding = {
  id: string;
  symbol: string;
  name: string;
  type: Investment['type'];
  cost: number;
  referenceValue: number | null;
  quote: number | null;
  weight: number;
};

export type XrayAllocation = {
  type: Investment['type'];
  cost: number;
  share: number;
  referenceValue: number | null;
  quoteCoverage: number;
};

export type PortfolioXrayResult = {
  totalCost: number;
  quotedCost: number;
  referenceValue: number | null;
  quoteCoverage: number;
  holdings: XrayHolding[];
  allocations: XrayAllocation[];
  topHolding: XrayHolding | null;
  unpricedSymbols: string[];
};

const investmentTypes: Investment['type'][] = ['stock', 'crypto', 'metal'];

function validQuote(prices: Record<string, number>, symbol: string): number | null {
  const value = prices[symbol];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function buildPortfolioXray(
  investments: Investment[],
  prices: Record<string, number>,
  today: string,
): PortfolioXrayResult {
  const rows = investments
    .filter((item) => dateKey(item.purchaseDate) <= today)
    .map((item) => {
      const units = Math.max(0, item.quantity);
      const cost = units * Math.max(0, item.purchasePrice);
      const quote = validQuote(prices, item.symbol);
      return {
        id: item.id,
        symbol: item.symbol,
        name: item.name || item.symbol,
        type: item.type,
        cost,
        quote,
        referenceValue: quote == null ? null : units * quote,
      };
    })
    .filter((item) => item.cost > 0);

  const totalCost = rows.reduce((acc, item) => acc + item.cost, 0);
  const quotedCost = rows.reduce((acc, item) => acc + (item.quote == null ? 0 : item.cost), 0);
  const quotedValue = rows.reduce((acc, item) => acc + (item.referenceValue ?? 0), 0);
  const allPriced = rows.every((item) => item.quote != null);
  const holdings: XrayHolding[] = rows
    .map((row) => ({ ...row, weight: totalCost ? row.cost / totalCost : 0 }))
    .sort((a, b) => b.cost - a.cost);

  const allocations: XrayAllocation[] = investmentTypes
    .map((type) => {
      const group = rows.filter((row) => row.type === type);
      const cost = group.reduce((acc, item) => acc + item.cost, 0);
      const groupQuotedCost = group.reduce(
        (acc, item) => acc + (item.quote == null ? 0 : item.cost),
        0,
      );
      const everyPriced = group.every((item) => item.quote != null);
      return {
        type,
        cost,
        share: totalCost ? cost / totalCost : 0,
        referenceValue: everyPriced
          ? group.reduce((acc, item) => acc + (item.referenceValue ?? 0), 0)
          : null,
        quoteCoverage: cost ? groupQuotedCost / cost : 0,
      };
    })
    .filter((item) => item.cost > 0);

  const unpricedSymbols = [
    ...new Set(rows.filter((item) => item.quote == null).map((item) => item.symbol)),
  ];

  return {
    totalCost,
    quotedCost,
    referenceValue: rows.length && allPriced ? quotedValue : null,
    quoteCoverage: totalCost ? quotedCost / totalCost : 0,
    holdings,
    allocations,
    topHolding: holdings[0] || null,
    unpricedSymbols,
  };
}

/* -------------------------------------------------------------------------- */
/*  Debt Payoff Optimizer (Pro)                                               */
/* -------------------------------------------------------------------------- */

export type DebtAccount = {
  id: string;
  name: string;
  balance: number;
  apr: number;
};

export type PayoffStrategy = 'avalanche' | 'snowball';

export type PayoffResult = {
  strategy: PayoffStrategy;
  feasible: boolean;
  months: number;
  totalInterest: number;
  totalPaid: number;
  order: string[];
  reason?: string;
};

export const MAX_PAYOFF_MONTHS = 600;
const EPSILON = 0.005;

const roundMoney = (value: number) => Math.round(value * 100) / 100;

export function suggestedDebtPayment(debts: DebtAccount[]): number {
  const total = debts.reduce((acc, debt) => acc + Math.max(0, debt.balance), 0);
  if (!total) return 0;
  return Math.max(25, Math.ceil((total * 0.02) / 5) * 5);
}

export function buildPayoffPlan(
  debts: DebtAccount[],
  monthlyPayment: number,
  strategy: PayoffStrategy,
): PayoffResult {
  const ordered = debts
    .filter((debt) => debt.balance > EPSILON)
    .map((debt) => ({
      ...debt,
      balance: Math.max(0, debt.balance),
      apr: Math.max(0, debt.apr),
    }))
    .sort((a, b) =>
      strategy === 'avalanche'
        ? b.apr - a.apr || a.balance - b.balance || a.name.localeCompare(b.name)
        : a.balance - b.balance || b.apr - a.apr || a.name.localeCompare(b.name),
    );
  const order = ordered.map((debt) => debt.name);
  const empty: PayoffResult = {
    strategy,
    feasible: true,
    months: 0,
    totalInterest: 0,
    totalPaid: 0,
    order,
  };
  if (!ordered.length) return empty;
  if (!Number.isFinite(monthlyPayment) || monthlyPayment <= 0)
    return {
      ...empty,
      feasible: false,
      reason: 'Enter a monthly payment greater than zero.',
    };

  let totalInterest = 0;
  let totalPaid = 0;
  let months = 0;

  for (let month = 1; month <= MAX_PAYOFF_MONTHS; month++) {
    let monthInterest = 0;
    for (const debt of ordered) {
      if (debt.balance <= 0) continue;
      const interest = (debt.balance * debt.apr) / 1200;
      debt.balance += interest;
      monthInterest += interest;
    }
    if (monthlyPayment <= monthInterest + EPSILON)
      return {
        ...empty,
        feasible: false,
        reason: 'Monthly payment does not cover the interest charged.',
      };

    let available = monthlyPayment;
    for (const debt of ordered) {
      if (available <= 0) break;
      if (debt.balance <= 0) continue;
      const payment = Math.min(debt.balance, available);
      debt.balance -= payment;
      available -= payment;
    }
    totalInterest += monthInterest;
    totalPaid += monthlyPayment - available;
    months = month;
    if (ordered.every((debt) => debt.balance <= EPSILON)) {
      return {
        strategy,
        feasible: true,
        months,
        totalInterest: roundMoney(totalInterest),
        totalPaid: roundMoney(totalPaid),
        order,
      };
    }
  }

  return {
    ...empty,
    feasible: false,
    reason: 'Payment is too low to clear these debts within 50 years.',
  };
}

export function compareDebtStrategies(debts: DebtAccount[], monthlyPayment: number) {
  return {
    avalanche: buildPayoffPlan(debts, monthlyPayment, 'avalanche'),
    snowball: buildPayoffPlan(debts, monthlyPayment, 'snowball'),
  };
}

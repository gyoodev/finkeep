import type { AdvisorReportInput } from '@/ai/flows/advisor-report';
import { dateKey, type analyze } from './finance';
import type { Investment, Transaction } from './types';

type Analysis = ReturnType<typeof analyze>;

type Source = {
  f: Analysis;
  month: string;
  profile?: { name?: string | null; currency?: string | null } | null;
  data: { transactions: Transaction[]; investments: Investment[] };
};

export function buildAdvisorReportInput({ f, month, profile, data }: Source): AdvisorReportInput {
  const categoryMap = new Map<string, number>();
  for (const row of f.rows) {
    if (row.type !== 'Expense') continue;
    categoryMap.set(row.category, (categoryMap.get(row.category) || 0) + row.amount);
  }
  const topCategories = [...categoryMap.entries()]
    .map(([category, amount]) => ({ category: category.slice(0, 80), amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 12);

  const largestExpenses = f.rows
    .filter((row) => row.type === 'Expense')
    .slice()
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6)
    .map((row) => ({
      description: row.description.slice(0, 160),
      category: row.category.slice(0, 80),
      amount: row.amount,
      date: dateKey(row.date),
    }));

  const holdings = (data.investments || [])
    .filter((item) => dateKey(item.purchaseDate) <= f.today)
    .map((item) => ({ ...item, cost: item.quantity * item.purchasePrice }));
  const totalCost = holdings.reduce((acc, item) => acc + item.cost, 0);

  return {
    month,
    name: profile?.name?.slice(0, 120) || 'FinKeep user',
    currency: profile?.currency || 'USD',
    cash: f.cash,
    worth: f.worth,
    liabilities: f.liabilities,
    income: f.stats.income,
    expenses: f.stats.expenses,
    net: f.stats.net,
    score: f.score,
    budgets: f.spending(month)
      .slice(0, 40)
      .map((budget) => ({
        category: budget.category.slice(0, 80),
        allocated: budget.allocated,
        spent: budget.spent,
      })),
    goals: f.goals.slice(0, 40).map((goal) => ({
      name: goal.name.slice(0, 120),
      target: goal.amount,
      saved: goal.progress,
      targetDate: String(goal.date || '').slice(0, 20),
    })),
    debts: f.debts.slice(0, 40).map((debt) => ({
      name: debt.name.slice(0, 120),
      remaining: f.remaining(debt),
      apr: debt.rate,
    })),
    topCategories,
    largestExpenses,
    investments: {
      cost: f.cost,
      holdings: holdings.slice(0, 40).map((item) => ({
        symbol: item.symbol.slice(0, 24),
        type: item.type.slice(0, 24),
        weight: totalCost ? item.cost / totalCost : 0,
      })),
    },
  };
}

export function formatAdvisorReport(report: {
  headline: string;
  summary: string;
  wins: string[];
  risks: string[];
  actions: string[];
}): string {
  const section = (title: string, items: string[]) =>
    items.length ? `\n\n${title}\n${items.map((item) => `• ${item}`).join('\n')}` : '';
  return [
    report.headline,
    report.summary,
    section('Wins', report.wins),
    section('Watch-outs', report.risks),
    section('Next actions', report.actions),
  ]
    .filter(Boolean)
    .join('\n');
}

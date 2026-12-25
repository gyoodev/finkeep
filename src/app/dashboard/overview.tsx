'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WeeklyInsight } from './weekly-insight';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Eye,
  EyeOff,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  ChevronUp,
  ChevronDown,
  ArrowUpRightFromSquare,
  Wallet,
  ChartNoAxesCombined,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { format, parseISO, subMonths } from 'date-fns';
import { useWorkspace } from './workspace';
import { Activity } from './entry';
import { plan } from '@/components/main-nav';
import { dateKey, totals, sum } from '@/lib/finance';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

const colors = ['#059669', '#6366f1', '#f59e0b', '#0ea5e9', '#e87992', '#64748b'];
export function Trends() {
  const { f, month, money, hidden } = useWorkspace();
  const [months, setMonths] = useState(6);
  const series = Array.from({ length: months }, (_, i) => {
    const date = subMonths(parseISO(month + '-01'), months - 1 - i);
    return {
      name: format(date, 'MMM'),
      ...totals(f.posted.filter((t) => dateKey(t.date).startsWith(format(date, 'yyyy-MM')))),
    };
  });
  return (
    <>
      <div className="line flex-wrap mb-3">
        <p className="hint">
          <span className="text-emerald-600">● Income</span>　
          <span className="text-indigo-500">● Expenses</span>
        </p>
        <div className="period-switch" role="group" aria-label="Cash flow period">
          {[3, 6, 12].map((n) => (
            <button key={n} aria-pressed={months === n} onClick={() => setMonths(n)}>
              {n}M
            </button>
          ))}
        </div>
      </div>
      <div className="h-56">
        <ResponsiveContainer>
          <AreaChart data={series} margin={{ top: 10, right: 14 }}>
            <defs>
              {['income', 'expenses'].map((key, i) => (
                <linearGradient key={key} id={key} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={colors[i]} stopOpacity=".25" />
                  <stop offset="100%" stopColor={colors[i]} stopOpacity=".01" />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={12} />
            <YAxis
              width={48}
              axisLine={false}
              tickLine={false}
              fontSize={11}
              tickFormatter={(v) =>
                hidden ? '' : Intl.NumberFormat(undefined, { notation: 'compact' }).format(v)
              }
            />
            <Tooltip
              formatter={(v) => money(Number(v))}
              contentStyle={{ background: 'hsl(var(--card))', borderRadius: 12 }}
            />
            {['income', 'expenses'].map((key, i) => (
              <Area
                isAnimationActive={
                  typeof window !== 'undefined' &&
                  !window.matchMedia('(prefers-reduced-motion: reduce)').matches
                }
                key={key}
                type="monotone"
                dataKey={key}
                strokeWidth={2.5}
                stroke={colors[i]}
                fill={`url(#${key})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function Breakdown() {
  const router = useRouter();
  const { f, money } = useWorkspace();
  const expenses = f.rows.filter((t) => t.type === 'Expense');
  const rows = [...new Set(expenses.map((t) => t.category))]
    .map((name) => ({
      name,
      value: sum(
        expenses.filter((t) => t.category === name),
        (t) => t.amount,
      ),
    }))
    .sort((a, b) => b.value - a.value);
  if (!rows.length) return <p className="hint">Add expenses to explore spending by category.</p>;
  return (
    <div className="flex flex-wrap gap-3 items-center">
      <PieChart width={142} height={156}>
        <Pie
          data={rows}
          dataKey="value"
          innerRadius={45}
          outerRadius={68}
          paddingAngle={2}
          isAnimationActive={false}
          cursor="pointer"
          onClick={(_, index) =>
            router.push(`/dashboard/transactions?category=${encodeURIComponent(rows[index].name)}`)
          }
        >
          {rows.map((r, i) => (
            <Cell key={r.name} fill={colors[i % colors.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => money(Number(v))} />
      </PieChart>
      <div className="space-y-3 flex-1 min-w-32">
        {rows.map((r, i) => (
          <Link
            className="line text-sm hover:text-primary"
            key={r.name}
            href={`/dashboard/transactions?category=${encodeURIComponent(r.name)}`}
          >
            <span>
              <span style={{ color: colors[i % colors.length] }}>● </span>
              {r.name}
            </span>
            <b>{money(r.value)}</b>
          </Link>
        ))}
      </div>
    </div>
  );
}
const defaults = [
  'Cash flow',
  'Spending',
  'Recent transactions',
  'Upcoming bills',
  'Savings goals',
  'Budgets',
];
export default function Dashboard() {
  const { f, data, uid, money, month, hidden, hide, edit, can } = useWorkspace();
  const customDashboard = can('customDashboard');
  const [customize, toggle] = useState(false);
  const key = `layout-${uid}`;
  const [order, setOrder] = useState<string[]>(
    () => JSON.parse(localStorage.getItem(key) || 'null') || defaults,
  );
  const visibleOrder = customDashboard ? order : defaults;
  function save(list: string[]) {
    setOrder(list);
    localStorage.setItem(key, JSON.stringify(list));
  }
  const [dismissed, dismiss] = useState(false);
  const name = data.userProfile?.name?.split(' ')[0];
  const budgets = f.spending(month);
  const bills = f.upcoming.filter((i) => i.type === 'Expense');
  const top = budgets
    .filter((b) => b.allocated > 0)
    .sort((a, b) => b.spent / b.allocated - a.spent / a.allocated)[0];
  const widgets = [
    <Trends />,
    <Breakdown />,
    <Activity rows={f.rows.slice(0, 5)} />,
    bills.length ? (
      bills.slice(0, 5).map((i) => (
        <div className="line text-sm" key={i.id + i.date}>
          <div>
            {i.name}
            <p className="hint">{i.date}</p>
          </div>
          <b>{money(i.amount)}</b>
        </div>
      ))
    ) : (
      <Link className="text-primary" href={plan('recurring')}>
        Schedule a payment →
      </Link>
    ),
    f.goals.length ? (
      f.goals.map((i) => (
        <div key={i.id}>
          <div className="line mb-2 text-sm">
            <b>{i.name}</b>
            {money(i.progress)} / {money(i.amount)}
          </div>
          <Progress value={Math.min(100, (i.progress / i.amount) * 100)} />
        </div>
      ))
    ) : (
      <Link className="text-primary" href={plan('goals')}>
        Create your first goal →
      </Link>
    ),
    budgets.length ? (
      budgets.map((b) => (
        <div key={b.id}>
          <div className="line mb-2 text-sm">
            <b>{b.category}</b>
            {money(b.allocated - b.spent)} left
          </div>
          <Progress value={Math.min(100, (b.spent / b.allocated) * 100)} />
        </div>
      ))
    ) : (
      <Link className="text-primary" href="/dashboard/budgets">
        Set a monthly budget →
      </Link>
    ),
  ];
  const links = [
    plan('reports'),
    plan('reports'),
    '/dashboard/transactions',
    plan('calendar'),
    plan('goals'),
    '/dashboard/budgets',
  ];
  return (
    <div className="space-y-5">
      <div className="line">
        <div>
          <h1>Welcome back{name ? `, ${name}` : ''}</h1>
          <p className="hint">{format(parseISO(month + '-01'), 'MMMM yyyy')} overview</p>
        </div>
        <Button
          variant="outline"
          aria-label="Customize"
          onClick={() => (can('customDashboard') ? toggle(!customize) : location.assign('/dashboard/pricing'))}
        >
          <SlidersHorizontal size={16} />
          <span className="hidden sm:inline ml-2">Customize</span>
        </Button>
      </div>
      {customize && customDashboard && (
        <div className="panel">
          {[...visibleOrder, ...defaults.filter((n) => !visibleOrder.includes(n))].map((n, i) => (
            <div className="line" key={n}>
              <label>
                <input
                  type="checkbox"
                  checked={visibleOrder.includes(n)}
                  onChange={() => save(visibleOrder.includes(n) ? visibleOrder.filter((x) => x !== n) : [...visibleOrder, n])}
                />{' '}
                {n}
              </label>
              {visibleOrder.includes(n) && (
                <div>
                  {[-1, 1].map((d) => (
                    <button
                      className="disabled:opacity-20 p-1"
                      key={d}
                      disabled={!visibleOrder[i + d]}
                      aria-label={d < 0 ? 'Move up' : 'Move down'}
                      onClick={() => {
                        const list = [...visibleOrder];
                        list.splice(i, 1);
                        list.splice(i + d, 0, n);
                        save(list);
                      }}
                    >
                      {d < 0 ? <ChevronUp /> : <ChevronDown />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <section className="money-surface rounded-2xl p-6 text-white">
          <div className="line text-sm text-emerald-100">
            Net worth today · at cost
            <button aria-label="Hide or reveal dashboard amounts" onClick={() => hide(!hidden)}>
              {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <Link href={plan('worth')} className="block my-3 font-semibold tracking-tight text-3xl sm:text-4xl">
            {money(f.worth)}
          </Link>
          <div className="text-sm text-emerald-100">
            Cash {money(f.cash)}　·　Goals funded {money(f.reserved)}
          </div>
        </section>
        <section className="panel flex items-center gap-5">
          <div
            className="rounded-full shrink-0 p-2"
            style={{ background: `conic-gradient(#10b981 ${f.score || 0}%,hsl(var(--muted)) 0)` }}
          >
            <div className="rounded-full grid place-items-center bg-card h-20 w-20 font-bold text-2xl">
              {f.score ?? '—'}
            </div>
          </div>
          <div>
            <h2>Financial health</h2>
            <p className="hint">
              {f.score === null ? 'Record income to see a score.' : 'Estimated score out of 100'}
            </p>
            <Link className="text-primary text-sm" href={plan('worth')}>
              How it works →
            </Link>
          </div>
        </section>
      </div>
      <div className="quick-actions grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Button variant="outline" onClick={() => edit({ type: 'Income' })}>
          <ArrowDownLeft className="text-primary mr-2" size={18} />
          Income
        </Button>
        <Button onClick={() => edit({ type: 'Expense' })}>
          <ArrowUpRight size={18} className="mr-2" />
          Expense
        </Button>
        <Button asChild variant="outline">
          <Link href={plan('transfers')}>
            <ArrowLeftRight size={17} className="mr-2" />
            Transfer
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={plan('scan')}>
            <ScanLine size={17} className="mr-2" />
            Scan receipt
          </Link>
        </Button>
      </div>
      <div className="metrics grid grid-cols-2 xl:grid-cols-4 gap-4">
        {(['income', 'expenses', 'net'] as const).map((k, i) => (
          <div className="panel !space-y-2" key={k}>
            <div className="metric-icon">
              {i === 0 ? <ArrowDownLeft /> : i === 1 ? <ArrowUpRight /> : <ChartNoAxesCombined />}
            </div>
            <p className="hint">{['Income', 'Expenses', 'Net cash flow'][i]}</p>
            <strong className="block text-xl">{money(f.stats[k])}</strong>
            <p className="text-xs text-muted-foreground">{money(f.previous[k])} last month</p>
          </div>
        ))}
        <Link href={plan('worth')} className="panel !space-y-2">
          <div className="metric-icon">
            <Wallet />
          </div>
          <p className="hint">Safe to spend today</p>
          <strong className="block text-xl text-primary">{money(f.safe)}</strong>
          <p className="text-xs text-muted-foreground">Daily estimate · {f.days} days</p>
        </Link>
      </div>
      {!dismissed && (
        <div className="flex gap-3 items-start p-4 bg-accent text-accent-foreground rounded-2xl text-sm">
          <Sparkles size={19} className="shrink-0" />
          <div className="flex-1">
            {top
              ? `${top.category}: ${Math.round((100 * top.spent) / top.allocated)}% of budget used. `
              : `Last seven days: ${money(f.weekly.expenses)} spent. `}
            <Link href="/dashboard/assistant" className="font-semibold underline">
              Ask FinKeep AI
            </Link>
            {!hidden && <WeeklyInsight />}
          </div>
          <button onClick={() => dismiss(true)}>Dismiss</button>
        </div>
      )}
      <div className="grid xl:grid-cols-2 gap-5">
        {visibleOrder.map((n) => {
          const i = defaults.indexOf(n);
          return (
            <section className="panel" key={n}>
              <Link href={links[i]} className="line hover:text-primary">
                <h2>{n}</h2>
                <ArrowUpRightFromSquare size={16} />
              </Link>
              {widgets[i]}
            </section>
          );
        })}
      </div>
    </div>
  );
}

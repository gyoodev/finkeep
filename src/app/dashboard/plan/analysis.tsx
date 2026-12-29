'use client';
import { useState } from 'react';
import { parseISO, endOfMonth, eachDayOfInterval, format } from 'date-fns';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { useWorkspace } from '../workspace';
import { Files } from '../files';
import { Trends, Breakdown } from '../overview';
import { dateKey, day, schedule, signed, totals, sum } from '@/lib/finance';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { plan } from '@/components/main-nav';
import { useAssetPrices } from '@/context/asset-price-context';

export function CalendarView() {
  const { month, data, money, edit } = useWorkspace();
  const start = parseISO(month + '-01'),
    end = endOfMonth(start);
  const days = eachDayOfInterval({ start, end });
  const scheduled = schedule(data.items, data.transactions, day(start), day(end));
  return (
    <section className="panel">
      <div className="line">
        <h2>{format(start, 'MMMM yyyy')}</h2>
        <Link className="text-primary" href={plan('recurring')}>
          + Schedule
        </Link>
      </div>
      <p className="hint">Select a day to add an entry. Select a scheduled item to record it.</p>
      <div className="grid md:grid-cols-7 gap-1">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <b className="hidden md:block text-xs" key={d}>
            {d}
          </b>
        ))}
        {Array.from({ length: start.getDay() }, (_, i) => (
          <div className="hidden md:block" key={i} />
        ))}
        {days.map((date) => {
          const key = day(date);
          return (
            <div className="rounded-xl border p-2 text-xs md:min-h-24 space-y-1" key={key}>
              <button className="font-bold" onClick={() => edit({ date: key })}>
                {format(date, 'd EEE')} +
              </button>
              {scheduled
                .filter((i) => i.date === key)
                .map((i) => (
                  <button
                    key={i.id}
                    className="block rounded bg-orange-100 text-orange-950 text-left p-1"
                    onClick={() =>
                      edit({
                        date: key,
                        description: i.name,
                        category: i.category,
                        amount: i.amount,
                        type: i.type,
                        recurringId: i.id,
                      })
                    }
                  >
                    {i.name} · {money(signed(i))}
                  </button>
                ))}
              {data.transactions
                .filter((t) => dateKey(t.date) === key)
                .map((t) => (
                  <button
                    className="block text-left bg-accent text-accent-foreground rounded p-1"
                    key={t.id}
                    onClick={() => edit(t)}
                  >
                    {t.description} · {money(signed(t))}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Reports({ custom = false }: { custom?: boolean }) {
  const { month, f, money, hidden } = useWorkspace();
  const [annual, toggle] = useState(false);
  const [from, setFrom] = useState(`${month}-01`);
  const [to, setTo] = useState(() => day(endOfMonth(parseISO(`${month}-01`))));
  const [category, setCategory] = useState('');
  const period = annual ? month.slice(0, 4) : month;
  const rows = f.posted.filter((t) => {
    const date = dateKey(t.date);
    return custom ? !!from && !!to && date >= from && date <= to && (!category || t.category === category) : date.startsWith(period);
  });
  const stats = totals(rows);
  return (
    <>
      {custom ? (
        <section className="panel">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="entry">From
              <input className="field" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} />
            </label>
            <label className="entry">Through
              <input className="field" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} />
            </label>
            <label className="entry">Category
              <select className="field" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {[...new Set(f.posted.map(t => t.category))].sort().map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          {(!from || !to || from > to) && <p role="alert">Choose a valid date range.</p>}
        </section>
      ) : <div className="line">
        <h2>{period} statement</h2>
        <Button variant="outline" onClick={() => toggle(!annual)}>
          {annual ? 'Monthly' : 'Annual'} view
        </Button>
      </div>}
      {hidden ? <p>Reveal dashboard amounts to export.</p> : <Files rows={rows} report />}
      <div className="panel">
        <div className="flex flex-wrap gap-6">
          <b>Income {money(stats.income)}</b>
          <b>Expenses {money(stats.expenses)}</b>
          <b>Net {money(stats.net)}</b>
        </div>
        {custom ? <p className="hint">{rows.length} posted transactions</p> : annual ? (
          Array.from({ length: 12 }, (_, i) => {
            const label = `${period}-${String(i + 1).padStart(2, '0')}`;
            return (
              <p key={label} className="line">
                {label}
                <b>{money(totals(rows.filter((t) => dateKey(t.date).startsWith(label))).net)}</b>
              </p>
            );
          })
        ) : (
          <Breakdown />
        )}
      </div>
      {!custom && <div className="panel">
        <h2>Cash flow through {month}</h2>
        <Trends />
      </div>}
      <div className="panel">
        <h2>Transactions</h2>
        {rows.map((t) => (
          <p className="line text-sm" key={t.id}>
            {dateKey(t.date)} · {t.description} · {t.category}
            <b>{money(signed(t))}</b>
          </p>
        ))}
      </div>
    </>
  );
}

export function ScenarioLab() {
  const { f, money } = useWorkspace();
  const [purchase, setPurchase] = useState(0);
  return (
    <div className="panel">
      <h2>Scenario Lab &amp; cash forecast</h2>
      <label className="entry">
        Test a purchase
        <input
          className="field"
          type="number"
          min="0"
          value={purchase || ''}
          onChange={(e) => setPurchase(Math.max(0, +e.target.value))}
        />
      </label>
      {[30, 60, 90].map((n) => (
        <p key={n} className="line">
          In {n} days<b>{money(f.forecast(n) - purchase)}</b>
        </p>
      ))}
      <p className="hint">
        Scheduled items and future entries only. Unscheduled spending, interest and overdue bills are
        excluded.
      </p>
      <p>Daily estimate {money(f.safe)}</p>
      <p className="hint">
        Cash less funded goals and scheduled expenses before the next Salary entry (or 30 days), divided
        by {f.days} days.
      </p>
    </div>
  );
}

export function Worth() {
  const { f, data, money, write, hidden, currency, can } = useWorkspace();
  const { prices } = useAssetPrices();
  const points = f.of('snapshots').sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="panel">
          <h2>Today · {money(f.worth)}</h2>
          <p>Cash {money(f.cash)}</p>
          <p>Investments at cost {money(f.cost)}</p>
          <p>Outstanding principal {money(f.liabilities)}</p>
          <p className="hint">
            Balances assume a single profile currency. Investment purchases are tracked separately; deduct the
            invested cash from your opening balances if it is included.
          </p>
          <Button
            onClick={() =>
              write([
                {
                  kind: 'snapshots',
                  id: `worth_${f.today}`,
                  name: 'Net worth',
                  date: f.today,
                  amount: f.worth,
                  category: '',
                  currency,
                  from: '',
                  to: '',
                  progress: 0,
                  rate: 1,
                  type: 'Income',
                  cycle: 'Once',
                },
              ])
            }
          >
            Save today’s snapshot
          </Button>
        </div>
        <div className="panel">
          <h2>History</h2>
          {points.length ? (
            <div className="h-52">
              <ResponsiveContainer>
                <LineChart data={points}>
                  <XAxis dataKey="date" fontSize={10} />
                  <YAxis hide={hidden} />
                  <Tooltip formatter={(v) => money(Number(v))} />
                  <Line dataKey="amount" stroke="#10b981" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="hint">Save snapshots to compare net worth over time.</p>
          )}
        </div>
        {can('forecasts') ? (
          <ScenarioLab />
        ) : (
          <Link href="/dashboard/pricing" className="panel">
            Unlock forecasts and Scenario Lab with Pro →
          </Link>
        )}
        <div className="panel">
          <h2>Financial health · {f.score ?? '—'}/100</h2>
          <p>Save 20% of monthly income · 40 points</p>
          <p>Hold three months of expenses · 30 points</p>
          <p>Low outstanding debt · 30 points</p>
          <p className="hint">
            Each part scales linearly. Cash coverage uses last month’s expenses, falling back to this month’s
            expenses or income. Debt points reach zero at 12 times monthly income. This is a planning
            estimate.
          </p>
        </div>
      </div>
      {can('portfolioXray') ? (
        <section className="panel">
          <h2>Portfolio allocation at cost</h2>
          {['stock', 'crypto', 'metal'].map((type) => {
            const group = data.investments.filter(
              (i) => i.type === type && dateKey(i.purchaseDate) <= f.today,
            );
            const cost = sum(group, (i) => i.quantity * i.purchasePrice);
            return (
              <p className="line capitalize" key={type}>
                {type} · {f.cost ? ((cost / f.cost) * 100).toFixed(1) : 0}%{' '}
                <span>
                  {money(cost)} ·{' '}
                  {group.some((i) => prices[i.symbol] == null)
                    ? 'Quote missing'
                    : `Reference ${money(sum(group, (i) => i.quantity * prices[i.symbol]))}`}
                </span>
              </p>
            );
          })}
          <p className="hint">Reference values use stored quotes and may be stale.</p>
        </section>
      ) : (
        <Link href="/dashboard/pricing" className="panel">
          Unlock Portfolio X-ray with Pro →
        </Link>
      )}
    </>
  );
}

export function Calculators() {
  const { money, f } = useWorkspace();
  const [mode, setMode] = useState('Compound interest');
  const [principal, setPrincipal] = useState(10000),
    [rate, setRate] = useState(5),
    [years, setYears] = useState(10),
    [payment, setPayment] = useState(100);
  const loan = ['Mortgage', 'Loan'].includes(mode),
    emergency = mode === 'Emergency fund';
  const n = years * 12,
    r = rate / 1200,
    growth = (1 + r) ** n;
  const result = loan
    ? r
      ? (principal * r) / (1 - 1 / growth)
      : principal / n
    : principal * growth + payment * (r ? (growth - 1) / r : n);
  const expenses = f.previous.expenses || f.stats.expenses;
  return (
    <div className="panel max-w-xl">
      <select
        aria-label="Calculator"
        className="field"
        value={mode}
        onChange={(e) => setMode(e.target.value)}
      >
        {['Compound interest', 'Mortgage', 'Loan', 'Retirement', 'Emergency fund'].map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      {emergency ? (
        <>
          <p>Monthly expenses {money(expenses)}</p>
          <p>Six-month target {money(expenses * 6)}</p>
          <p>Cash coverage {expenses ? `${(f.cash / expenses).toFixed(1)} months` : 'Add expenses first'}</p>
        </>
      ) : (
        <>
          {(
            [
              ['Principal', principal, setPrincipal],
              ['Annual rate (%)', rate, setRate],
              ['Years', years, setYears],
              ...(loan ? [] : [['Monthly contribution', payment, setPayment]]),
            ] as [string, number, (n: number) => void][]
          ).map(([label, value, set]) => (
            <label key={label} className="entry">
              {label}
              <input
                type="number"
                className="field"
                min="0"
                value={value}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
          ))}
          <h2>
            {loan ? 'Monthly payment' : 'Future balance'}:{' '}
            {years > 0 && rate >= 0 && principal >= 0 && payment >= 0 && Number.isFinite(result)
              ? money(result)
              : 'Check inputs'}
          </h2>
          <p className="hint">
            Monthly compounding and end-of-month payments, excluding fees, taxes and inflation.
          </p>
        </>
      )}
    </div>
  );
}

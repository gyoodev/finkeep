'use client';

import { useState } from 'react';
import { format, parseISO, subMonths } from 'date-fns';
import { dateKey, totals } from '@/lib/finance';
import { cashRunway, growthProjection } from '@/lib/ultra-planning';
import { useWorkspace } from '../workspace';

function Amount({ label, value, set, min = 0, max = 1e12 }: {
  label: string; value: number; set: (value: number) => void; min?: number; max?: number;
}) {
  return <label className="entry">{label}
    <input type="number" step="any" className="field" min={min} max={max}
      value={Number.isFinite(value) ? value : ''}
      onChange={event => set(event.target.valueAsNumber)} />
  </label>;
}

function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="money-surface p-6 text-white space-y-2" aria-live="polite">
      <p className="text-sm text-emerald-100">{label}</p>
      <p className="text-3xl font-bold tracking-tight">{value}</p>
      <p className="text-sm">{detail}</p>
    </div>
  );
}

const validAmount = (value: number) => value >= 0 && value <= 1e12;

export function CashRunway() {
  const { f, money, currency, hidden } = useWorkspace();
  const [spend, setSpend] = useState(() => {
    const start = format(subMonths(parseISO(f.today), 3), 'yyyy-MM');
    const rows = f.posted.filter(t => dateKey(t.date) >= start && dateKey(t.date) < f.current);
    const months = new Set(rows.filter(t => t.type === 'Expense').map(t => dateKey(t.date).slice(0, 7)));
    return Math.round(totals(rows).expenses / (months.size || 1) * 100) / 100;
  });
  const [income, setIncome] = useState(0);
  const [shock, setShock] = useState(0);
  const [months, setMonths] = useState(6);
  const cash = f.cash - f.reserved;
  const result = cashRunway(cash, spend, income, shock, months);
  if (hidden) return <p className="panel">Reveal dashboard amounts to model your cash runway.</p>;
  return (
    <>
      <p className="hint">Test a loss of income or an unexpected bill. You have {money(cash)} in cash after setting aside funded goals.</p>
      <section className="panel">
        <h2>Stress test · {currency}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Amount label="Monthly spending" value={spend} set={setSpend} />
          <Amount label="Remaining monthly income" value={income} set={setIncome} />
          <Amount label="One-time emergency cost" value={shock} set={setShock} />
          <label className="entry">Target coverage
            <select className="field" value={months} onChange={e => setMonths(+e.target.value)}>
              {[3, 6, 9, 12].map(n => <option key={n} value={n}>{n} months</option>)}
            </select>
          </label>
        </div>
        <p className="hint">Spending starts with the average of months with recorded expenses in the last three full months. Adjust it to reflect essential costs.</p>
      </section>
      {![spend, income, shock].every(validAmount) || !spend ? <p role="status">Enter positive monthly spending and nonnegative income and emergency costs.</p> : (
        <>
          <Summary label="Estimated cash runway"
            value={result.available < 0 ? 'Immediate shortfall' : result.burn <= 0 ? 'Income covers spending' : `${result.coverage.toFixed(1)} months`}
            detail={result.gap ? `Add ${money(result.gap)} to cover ${months} months.` : `Your ${months}-month target is covered.`} />
          <section className="panel">
            <h2>Projected cash after the emergency</h2>
            {[0, 3, 6, 9, 12].map(n => (
              <div className="line text-sm" key={n}><span>{n ? `Month ${n}` : 'Today'}</span>
                <b className={result.balance(n) < 0 ? 'text-destructive' : 'text-primary'}>{money(result.balance(n))}</b>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}

export function InvestmentGrowth() {
  const { f, money, currency, hidden } = useWorkspace();
  const [initial, setInitial] = useState(() => Math.round(f.cost * 100) / 100);
  const [monthly, setMonthly] = useState(100);
  const [rate, setRate] = useState(6);
  const [inflation, setInflation] = useState(2);
  const [years, setYears] = useState(15);
  const valid = [initial, monthly].every(validAmount) && rate >= -99 && rate <= 100 && inflation >= 0 && inflation <= 100;
  const timeline = valid ? growthProjection(initial, monthly, rate, inflation, years) : [];
  const end = timeline.at(-1);
  const peak = Math.max(1, ...timeline.map(point => point.balance));
  if (hidden) return <p className="panel">Reveal dashboard amounts to model your investments.</p>;
  return (
    <>
      <p className="hint">Compare portfolio growth with purchasing power. Your starting balance defaults to the purchase cost of your investments. Edit it to use today’s value.</p>
      <section className="panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <Amount label={`Starting balance (${currency})`} value={initial} set={setInitial} />
          <Amount label={`Monthly contribution (${currency})`} value={monthly} set={setMonthly} />
          <Amount label="Annual return (%)" value={rate} set={setRate} min={-99} max={100} />
          <Amount label="Annual inflation (%)" value={inflation} set={setInflation} max={100} />
        </div>
        <label className="entry">Time horizon · {years} years
          <input type="range" min="2" max="40" className="w-full accent-primary" value={years} onChange={e => setYears(+e.target.value)} />
        </label>
      </section>
      {!end ? <p role="alert">Check your amounts, annual return (−99 to 100%) and inflation (0 to 100%).</p> : (
        <>
          <Summary label={`Projected balance in ${years} years`} value={money(end.balance)}
            detail={`${money(end.real)} in today’s money after inflation`} />
          <section className="panel">
            <div className="line flex-wrap text-sm"><b>Capital invested · {money(end.invested)}</b><b>Estimated return · {money(end.gain)}</b></div>
            <div className="flex items-end gap-1 h-40 border-b" aria-hidden>
              {timeline.map(point => <div key={point.year} className="flex-1 rounded-t bg-primary/30 relative"
                style={{ height: `${point.balance / peak * 100}%` }}>
                <div className="absolute inset-x-0 bottom-0 bg-primary rounded-t" style={{ height: `${point.balance ? point.real / point.balance * 100 : 0}%` }} />
              </div>)}
            </div>
            <div className="line text-xs text-muted-foreground"><span>Year 1</span><span>Year {years}</span></div>
            <div className="grid grid-cols-[auto_1fr_1fr] gap-3 text-right text-sm">
              <b>Year</b><b>Balance</b><b className="text-primary">Today’s money</b>
              {timeline.filter(p => p.year % Math.ceil(years / 5) === 0 || p.year === years).map(p =>
                <div className="contents" key={p.year}><span>{p.year}</span><span>{money(p.balance)}</span><span className="text-primary">{money(p.real)}</span></div>)}
            </div>
            <p className="hint">Illustration with constant annual rates and month-end contributions. Excludes fees and taxes. Actual returns vary.</p>
          </section>
        </>
      )}
    </>
  );
}

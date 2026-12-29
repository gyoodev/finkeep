'use client';

import { useState } from 'react';
import { addMonths, format, parseISO, subMonths } from 'date-fns';
import { Button } from '@/components/ui/button';
import { authenticatedFetch } from '@/lib/api';
import { dateKey, totals } from '@/lib/finance';
import { unusualExpenses } from '@/lib/ultra-models';
import type { UltraView } from '@/lib/ultra-catalog';
import { useWorkspace } from '../../workspace';

type Advice = { assessment: string; actions: string[]; caveat: string };
export function Insights({ view }: { view: UltraView }) {
  const { month, f, money, currency, uid } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<Advice>();
  const [selected, setSelected] = useState<string[]>([]);
  const { income, expenses, net } = f.stats;
  const history = Array.from({ length: 6 }, (_, i) => {
    const period = format(subMonths(parseISO(f.today), 6 - i), 'yyyy-MM');
    const rows = f.posted.filter((t) => dateKey(t.date).startsWith(period));
    return { period, expenses: rows.length ? totals(rows).expenses : null };
  });
  const recorded = history.flatMap((r) => (r.expenses === null ? [] : [r.expenses]));
  const forecast =
    recorded.length < 2
      ? null
      : recorded.reduce((s, n, i) => s + n * (i + 1), 0) / ((recorded.length * (recorded.length + 1)) / 2);
  const next = format(addMonths(parseISO(f.today), 1), 'MMMM yyyy');
  const flags = unusualExpenses(f.posted, month);
  const subscriptions = f
    .of('recurring')
    .filter((i) => i.type === 'Expense' && i.cycle !== 'Once')
    .map((i) => ({
      id: i.id,
      label: i.name,
      annual: i.amount * (i.cycle === 'Weekly' ? 52 : i.cycle === 'Yearly' ? 1 : 12),
    }));
  const annual = subscriptions.reduce((sum, r) => sum + r.annual, 0);
  const savings = subscriptions.filter((r) => selected.includes(r.id)).reduce((sum, r) => sum + r.annual, 0);
  const metrics: [string, string][] = [
    [`Income · ${month}`, money(income)],
    ['Expenses', money(expenses)],
    ['Net', money(net)],
    ['Savings rate', income ? `${((net / income) * 100).toFixed(1)}%` : 'No income recorded'],
    ['Cash after funded goals', money(f.cash - f.reserved)],
    ['Outstanding debts', money(f.liabilities)],
    ['Net worth at cost', money(f.worth)],
  ];
  const summary = JSON.stringify({
    currency,
    asOf: f.today,
    ...(view === 'predictor'
      ? { history, next, weightedAverage: forecast }
      : view === 'anomalies'
        ? {
            month,
            count: flags.length,
            examples: flags.slice(0, 20).map(({ row, reason }) => ({ amount: row.amount, reason })),
          }
        : view === 'audit'
          ? {
              count: subscriptions.length,
              annual,
              possibleSavings: savings,
              annualCosts: subscriptions.slice(0, 40).map((r) => r.annual),
            }
          : {
              month,
              income,
              expenses,
              net,
              cash: f.cash,
              reserved: f.reserved,
              debts: f.liabilities,
              worth: f.worth,
              history,
              score: f.score,
            }),
  });
  const ready =
    view === 'predictor'
      ? forecast !== null
      : view === 'audit'
        ? subscriptions.length > 0
        : view === 'anomalies'
          ? flags.length > 0
          : !!(f.rows.length || f.cash || f.liabilities || f.cost);
  async function generate() {
    setBusy(true);
    setError('');
    try {
      const response = await authenticatedFetch(
        '/api/genkit',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ flow: 'advancedAI', input: { task: view, summary } }),
          signal: AbortSignal.timeout(60000),
        },
        { uid, refresh: false },
      );
      const data = await response.json();
      if (!response.ok || !Array.isArray(data?.actions))
        throw new Error(data?.error || 'No analysis returned.');
      setReport(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis unavailable.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {view === 'predictor' ? (
        <section className="panel">
          <h2>Estimated expenses · {next}</h2>
          <p className="text-3xl font-bold">{forecast === null ? 'More history needed' : money(forecast)}</p>
          <p className="hint">
            Weighted average of the last six completed months with entries. More recent months weigh more. At
            least two months are required.
          </p>
          {history.map((r) => (
            <div key={r.period} className="line">
              <span>{r.period}</span>
              <b>{r.expenses === null ? 'No data' : money(r.expenses)}</b>
            </div>
          ))}
        </section>
      ) : view === 'anomalies' ? (
        <section className="panel">
          <h2>
            {flags.length} expenses to review · {month}
          </h2>
          <p className="hint">
            Checks for duplicate payments and amounts above twice the median of 3–12 previous purchases with
            the same description. Flags are suggestions for review.
          </p>
          {flags.map(({ row, reason }) => (
            <div key={row.id} className="border-t pt-3">
              <div className="line">
                <b>{row.description}</b>
                <b>{money(row.amount)}</b>
              </div>
              <p className="hint">
                {dateKey(row.date)} · {reason}
              </p>
            </div>
          ))}
        </section>
      ) : view === 'audit' ? (
        <section className="panel">
          <h2>Scheduled expenses · {money(annual)} per year</h2>
          <p className="hint">
            Select subscriptions to estimate savings. This does not cancel payments. Assumes 52 weekly, 12
            monthly or one yearly payment.
          </p>
          {subscriptions.map((r) => (
            <label key={r.id} className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={selected.includes(r.id)}
                disabled={busy}
                onChange={(e) => {
                  setSelected(e.target.checked ? [...selected, r.id] : selected.filter((id) => id !== r.id));
                  setReport(undefined);
                }}
              />
              {r.label}
              <b className="ml-auto">{money(r.annual)}/yr</b>
            </label>
          ))}
          <p className="font-semibold">
            Potential savings: {money(savings / 12)}/month · {money(savings)}/year
          </p>
          {f.suggestions.map((t) => (
            <p key={t.id} className="hint">
              Possible untracked recurring payment: {t.description} · {money(t.amount)}
            </p>
          ))}
          {!subscriptions.length && <p>Add recurring expenses in Bills &amp; subscriptions to audit them.</p>}
        </section>
      ) : (
        <section className="panel">
          <h2>
            {view === 'coach' ? 'Your next seven days' : `Current health score · ${f.score ?? '—'}/100`}
          </h2>
          {view === 'health' && (
            <p className="hint">
              Score uses current-month savings, cash coverage and debt relative to income. Below are your
              selected month and current balances.
            </p>
          )}
          {metrics.map(([label, value]) => (
            <div key={label} className="line">
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </section>
      )}
      <section className="panel">
        <h2>AI analysis</h2>
        <p className="hint">
          Generating an analysis sends this summary to the AI provider and uses one request from your monthly
          allowance. Merchant names and transaction descriptions are excluded. Verify recommendations before
          acting.
        </p>
        <details className="text-sm">
          <summary className="cursor-pointer">Review the data to be sent</summary>
          <pre className="whitespace-pre-wrap break-all p-3 bg-muted mt-2">
            {JSON.stringify(JSON.parse(summary), null, 2)}
          </pre>
        </details>
        {!ready && <p className="hint">Analysis requires relevant records or findings.</p>}
        <Button disabled={!ready || busy} onClick={generate}>
          {busy ? 'Analyzing…' : view === 'coach' ? 'Generate weekly plan' : 'Generate analysis'}
        </Button>
        {error && <p role="alert">{error}</p>}
        {report && (
          <article className="space-y-3 text-sm leading-relaxed">
            <p>{report.assessment}</p>
            <ol className="list-decimal pl-5 space-y-2">
              {report.actions.map((action, i) => (
                <li key={i}>{action}</li>
              ))}
            </ol>
            <p className="hint">{report.caveat}</p>
          </article>
        )}
      </section>
    </>
  );
}

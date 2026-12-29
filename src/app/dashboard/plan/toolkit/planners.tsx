'use client';

import { useState } from 'react';
import { addMonths, format, parseISO } from 'date-fns';
import Link from 'next/link';
import { useAssetPrices } from '@/context/asset-price-context';
import { useWorkspace } from '../../workspace';
import { annuityPayment, holdings, mortgageSchedule, reachGoal } from '@/lib/ultra-models';
import { growthProjection } from '@/lib/ultra-planning';
import type { UltraView } from '@/lib/ultra-catalog';

export function Portfolio({ view }: { view: 'risk' | 'rebalance' }) {
  const { data, f, money } = useWorkspace();
  const { prices } = useAssetPrices();
  const rows = holdings(data.investments, f.today, prices);
  const total = rows.reduce((n, r) => n + r.value, 0);
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [deposit, setDeposit] = useState(0);
  if (!total)
    return (
      <p className="panel">
        Add holdings with a positive value in{' '}
        <Link className="text-primary underline" href="/dashboard/investments">
          Investments
        </Link>{' '}
        first.
      </p>
    );
  const effective = 1 / rows.reduce((n, r) => n + (r.value / total) ** 2, 0);
  const equal = Math.floor(10000 / rows.length);
  const weights = rows.map(
    (r, i) => targets[r.symbol] ?? String((equal + (i < 10000 % rows.length ? 1 : 0)) / 100),
  );
  const assigned = weights.reduce((n, w) => n + Number(w), 0);
  const valid =
    weights.every((w) => w !== '' && +w >= 0 && +w <= 100) &&
    Math.abs(assigned - 100) < 0.00001 &&
    deposit >= 0 &&
    deposit <= 1e12;
  return (
    <>
      <div className="money-surface p-6 text-white space-y-2">
        <p>Estimated portfolio value</p>
        <p className="text-3xl font-bold">{money(total)}</p>
        <p className="text-sm">
          {rows.length} holdings · Largest position: {rows[0].symbol} (
          {((rows[0].value / total) * 100).toFixed(1)}%)
        </p>
      </div>
      {view === 'risk' ? (
        <section className="panel">
          <h2>Concentration risk</h2>
          <p>
            Your allocation has the same concentration as {effective.toFixed(1)} equally weighted positions.
          </p>
          <p>
            A 30% decline in {rows[0].symbol} alone would reduce your portfolio by{' '}
            {money(rows[0].value * 0.3)}.
          </p>
          <p className="hint">
            Based on the inverse sum of squared portfolio weights. This measures concentration only; it
            excludes volatility and correlations.
          </p>
        </section>
      ) : (
        <section className="panel">
          <label className="entry">
            Additional cash to invest
            <input
              className="field"
              type="number"
              min="0"
              value={Number.isFinite(deposit) ? deposit : ''}
              onChange={(e) => setDeposit(e.target.valueAsNumber)}
            />
          </label>
          <div className="line">
            <b>Targets: {assigned.toFixed(2)}%</b>
            <button className="text-primary text-sm" onClick={() => setTargets({})}>
              Reset to equal weights
            </button>
          </div>
          {!valid && <p role="alert">Use nonnegative amounts and weights totaling 100%.</p>}
        </section>
      )}
      <section className="panel">
        {rows.map((r, i) => {
          const weight = (r.value / total) * 100;
          const delta = ((total + deposit) * +weights[i]) / 100 - r.value;
          return (
            <div key={r.symbol} className="space-y-2 border-b pb-3 last:border-0">
              <div className="line text-sm">
                <b>
                  {r.symbol} · {weight.toFixed(1)}%
                </b>
                <span>
                  {money(r.value)} · {r.quoted ? 'Reference' : 'At cost'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${weight}%` }} />
              </div>
              {view === 'rebalance' && (
                <div className="line flex-wrap text-sm">
                  <label className="flex items-center gap-2 whitespace-nowrap">
                    Target %
                    <input
                      className="field !w-24"
                      aria-label={`${r.symbol} target percentage`}
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={weights[i]}
                      onChange={(e) => setTargets({ ...targets, [r.symbol]: e.target.value })}
                    />
                  </label>
                  {valid && (
                    <b>
                      {Math.abs(delta) < 0.005
                        ? 'Hold'
                        : `${delta > 0 ? 'Buy' : 'Sell'} ${money(Math.abs(delta))}`}
                    </b>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <p className="hint">
          Reference prices may be stale. Missing quotes use purchase cost. Illustrations exclude fees and
          taxes. No trades are placed.
        </p>
      </section>
    </>
  );
}

type Field = [label: string, initial: number, min?: number, max?: number, integer?: boolean];
const years: Field = ['Years', 20, 1, 60, true];
const rate: Field = ['Annual return (%)', 5, -50, 50];
const inflation: Field = ['Annual inflation (%)', 3, 0, 50];
const loanRate: Field = ['Mortgage rate (%)', 5, 0, 50];
const term: Field = ['Loan term (years)', 30, 1, 60, true];

export function Planner({ view }: { view: UltraView }) {
  const { f, money, currency, month } = useWorkspace();
  const capital: Field = ['Starting capital', Math.max(0, Math.round(f.cash + f.cost - f.liabilities))];
  const contribution: Field = ['Monthly savings', Math.max(0, Math.round(f.stats.net))];
  const expenses = Math.round(f.stats.expenses || f.previous.expenses);
  const fields: Partial<Record<UltraView, Field[]>> = {
    fire: [
      capital,
      contribution,
      ['Annual retirement spending', expenses * 12, 1],
      ['Withdrawal rate (%)', 4, 0.1, 20],
      ['Real annual return (%)', 4, -50, 50],
    ],
    millionaire: [capital, contribution, rate, ['Target years', 20, 1, 60, true]],
    inflation: [['Today’s amount', 10000, 1], inflation, years],
    mortgage: [['Outstanding loan', 200000, 1], loanRate, term, ['Extra payment per month', 200]],
    housing: [
      ['Purchase price', 300000, 1],
      ['Down payment (%)', 20, 0, 100],
      loanRate,
      term,
      ['Monthly rent', 1500],
      ['Annual upkeep & taxes (%)', 2, 0, 50],
      ['Annual home appreciation (%)', 2, -50, 50],
      ['Years in home', 10, 1, 60, true],
    ],
    purchase: [
      ['Purchase price', 500, 0.01],
      ['Monthly running costs', 0],
      contribution,
      [
        'Goal amount still needed',
        Math.max(0, Math.round(f.goals.reduce((n, g) => n + Math.max(0, g.amount - g.progress), 0))),
      ],
    ],
    retirement: [
      capital,
      contribution,
      ['Years until retirement', 25, 1, 60, true],
      ['Years in retirement', 30, 1, 60, true],
      rate,
      inflation,
      ['Desired monthly spending today', expenses],
      ['Monthly pension today', 0],
    ],
  };
  const inputs = fields[view]!;
  const [values, set] = useState(() => inputs.map(([, initial]) => String(initial)));
  const valid = inputs.every(
    ([, , min = 0, max = 1e12, integer], i) =>
      values[i] !== '' &&
      +values[i] >= min &&
      +values[i] <= max &&
      (!integer || Number.isInteger(+values[i])),
  );
  const assumptions = values.map(Number);
  const duration = (months: number | null) =>
    months === null
      ? 'Beyond 100 years'
      : months === 0
        ? 'Already reached'
        : `${format(addMonths(parseISO(f.today), months), 'MMM yyyy')} · ${months} months`;
  function results(): [string, string, string, ...[string, string][]] {
    switch (view) {
      case 'fire': {
        const [start, savings, spending, withdrawal, realReturn] = assumptions;
        const goal = (spending * 100) / withdrawal;
        return [
          'Financial independence target',
          money(goal),
          'Uses inflation-adjusted contributions and returns. Future withdrawals depend on actual returns.',
          ['Estimated independence', duration(reachGoal(start, savings, realReturn, goal))],
          ['Funding gap', money(Math.max(0, goal - start))],
          ['Progress', `${Math.min(100, (start / goal) * 100).toFixed(1)}%`],
        ];
      }
      case 'millionaire': {
        const [start, savings, annual, horizon] = assumptions;
        const goal = 1_000_000;
        const atTarget = growthProjection(start, savings, annual, 0, horizon)[horizon - 1];
        const gap = Math.max(0, goal - start * (1 + annual / 100) ** horizon);
        const factor = growthProjection(0, 1, annual, 0, horizon)[horizon - 1].balance;
        return [
          'Estimated million milestone',
          duration(reachGoal(start, savings, annual, goal)),
          'Target is one million in your base currency, with month-end deposits and constant nominal returns.',
          [`Balance in ${horizon} years`, money(atTarget.balance)],
          ['Monthly deposit needed for target date', money(gap / factor)],
          ['Projected investment gain', money(atTarget.gain)],
        ];
      }
      case 'inflation': {
        const [amount, annual, horizon] = assumptions;
        const factor = (1 + annual / 100) ** horizon;
        return [
          `Buying power in ${horizon} years`,
          money(amount / factor),
          'Assumes cash earns no interest and inflation stays constant.',
          ['Purchasing power lost', `${((1 - 1 / factor) * 100).toFixed(1)}%`],
          ['Future cost of the same goods', money(amount * factor)],
          ['Extra money required', money(amount * (factor - 1))],
        ];
      }
      case 'mortgage': {
        const [principal, apr, years, extra] = assumptions;
        const base = mortgageSchedule(principal, apr, years),
          early = mortgageSchedule(principal, apr, years, extra);
        return [
          'Interest saved',
          money(base.interest - early.interest),
          'Fixed nominal rate with monthly payments. Assumes extra payments reduce principal immediately, without penalties.',
          ['Regular monthly payment', money(base.payment)],
          ['With extra payment', money(base.payment + extra)],
          ['Months saved', String(base.months - early.months)],
          ['Payoff time', `${early.months} months`],
          ['Remaining interest', money(early.interest)],
        ];
      }
      case 'housing': {
        const [price, down, apr, years, monthlyRent, upkeep, appreciation, horizon] = assumptions;
        const loan = price * (1 - down / 100);
        const mortgage = mortgageSchedule(loan, apr, years, 0, horizon * 12);
        const value = price * (1 + appreciation / 100) ** horizon;
        const cost = mortgage.interest + ((price * upkeep) / 100) * horizon + price - value;
        const rent = monthlyRent * horizon * 12;
        return [
          'Lower estimated net cost',
          Math.abs(cost - rent) < 0.01
            ? 'Equal'
            : `${cost < rent ? 'Buy' : 'Rent'} · ${money(Math.abs(cost - rent))}`,
          'Buying cost is interest plus upkeep and taxes less appreciation. Assumes flat rent and annual costs, excluding closing fees, insurance and investment returns on savings.',
          ['Rent paid', money(rent)],
          ['Net buying cost', money(cost)],
          ['Monthly mortgage', money(mortgage.payment)],
          ['Estimated home equity', money(value - mortgage.balance)],
        ];
      }
      case 'purchase': {
        const [price, runningCosts, savings, goal] = assumptions;
        const after = savings - runningCosts;
        return [
          'Cash after purchase',
          money(f.cash - f.reserved - price),
          'Excludes savings already reserved for goals. The comparison assumes the purchase comes from funds otherwise available for your goal.',
          ['First-year cost', money(price + 12 * runningCosts)],
          ['Remaining monthly savings', money(after)],
          [
            'Time to goal without purchase',
            goal === 0 ? 'Complete' : savings ? `${Math.ceil(goal / savings)} months` : 'No surplus',
          ],
          ['Time including purchase', after > 0 ? `${Math.ceil((goal + price) / after)} months` : 'No surplus'],
        ];
      }
      default: {
        const [start, savings, until, years, annual, inflation, spending, pension] = assumptions;
        const realRate = ((1 + annual / 100) / (1 + inflation / 100) - 1) * 100;
        const balance = growthProjection(start, savings, realRate, 0, until)[until - 1].balance;
        const payout = annuityPayment(balance, realRate, years);
        return [
          'Monthly retirement income',
          money(payout + pension),
          'In today’s money. Savings and pension rise with inflation. Assumes the same real return during retirement and a zero ending balance.',
          ['Retirement portfolio', money(balance)],
          ['Monthly portfolio draw', money(payout)],
          ['Monthly spending gap', money(Math.max(0, spending - pension - payout))],
        ];
      }
    }
  }
  const result = valid ? results() : null;
  return (
    <>
      <p className="hint">
        Edit these assumptions in {currency}. Account-based estimates use current balances and the selected
        month ({month}). Changes here do not affect your records.
      </p>
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <section className="panel">
          <div className="line">
            <h2>Assumptions</h2>
            <button className="text-primary text-sm" onClick={() => set(inputs.map(([, n]) => String(n)))}>
              Reset
            </button>
          </div>
          {inputs.map(([label, , min = 0, max = 1e12, integer], i) => (
            <label key={label} className="entry">
              {label}
              <input
                className="field invalid:border-destructive"
                type="number"
                min={min}
                max={max}
                required
                step={integer ? 1 : 'any'}
                value={values[i]}
                onChange={(event) => set(values.map((v, k) => (i === k ? event.target.value : v)))}
              />
            </label>
          ))}
        </section>
        {result ? (
          <section className="space-y-4">
            <div className="money-surface p-6 text-white" aria-live="polite">
              <p className="text-sm">{result[0]}</p>
              <p className="mt-2 text-3xl font-bold">{result[1]}</p>
            </div>
            <div className="panel">
              {(result.slice(3) as [string, string][]).map(([label, value]) => (
                <div key={label} className="line text-sm">
                  <span>{label}</span>
                  <b className="text-right">{value}</b>
                </div>
              ))}
              <p className="hint border-t pt-4">{result[2]}</p>
            </div>
          </section>
        ) : (
          <p role="alert">Complete the highlighted fields using valid amounts and whole years.</p>
        )}
      </div>
    </>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard } from 'lucide-react';
import { useWorkspace } from '@/app/dashboard/workspace';
import {
  compareDebtStrategies,
  suggestedDebtPayment,
  type PayoffResult,
  type PayoffStrategy,
} from '@/lib/planning';
import { ToolBadge, ToolHeader, ToolLock } from './tool-shell';

function formatMonths(months: number) {
  if (!months) return 'Debt-free';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (!years) return `${months} mo`;
  return rest ? `${years} yr ${rest} mo` : `${years} yr`;
}

const strategies: { id: PayoffStrategy; label: string; hint: string }[] = [
  { id: 'avalanche', label: 'Avalanche', hint: 'Highest APR first' },
  { id: 'snowball', label: 'Snowball', hint: 'Smallest balance first' },
];

function StrategyCard({
  result,
  label,
  hint,
  money,
}: {
  result: PayoffResult;
  label: string;
  hint: string;
  money: (value: number) => string;
}) {
  return (
    <article className="space-y-3 rounded-2xl border bg-background p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <b className="block text-sm">{label}</b>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </div>
        {result.feasible && (
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-foreground">
            {formatMonths(result.months)}
          </span>
        )}
      </div>
      {result.feasible ? (
        <>
          <div>
            <p className="text-xs text-muted-foreground">Debt-free in</p>
            <strong className="text-2xl tracking-tight">{formatMonths(result.months)}</strong>
          </div>
          <p className="hint">
            Interest {money(result.totalInterest)} · Total paid {money(result.totalPaid)}
          </p>
          {!!result.order.length && (
            <ol className="space-y-1 text-xs text-muted-foreground">
              {result.order.slice(0, 4).map((name, index) => (
                <li key={`${name}-${index}`}>
                  {index + 1}. {name}
                </li>
              ))}
              {result.order.length > 4 && <li>…and {result.order.length - 4} more</li>}
            </ol>
          )}
        </>
      ) : (
        <p className="text-sm text-destructive">
          {result.reason || 'This payment plan does not clear the debt.'}
        </p>
      )}
    </article>
  );
}

export function DebtOptimizer() {
  const { f, money, can } = useWorkspace();
  const [custom, setCustom] = useState(false);
  const [paymentInput, setPaymentInput] = useState('');

  const debts = f.debts.map((debt) => ({
    id: debt.id,
    name: debt.name,
    balance: f.remaining(debt),
    apr: debt.rate,
  }));
  const outstanding = debts.filter((debt) => debt.balance > 0.005);
  const suggested = suggestedDebtPayment(debts);
  const parsed = Number(paymentInput);
  const payment = custom
    ? paymentInput !== '' && Number.isFinite(parsed)
      ? Math.max(0, parsed)
      : 0
    : suggested;
  const { avalanche, snowball } = compareDebtStrategies(debts, payment);
  const results: Record<PayoffStrategy, PayoffResult> = { avalanche, snowball };

  if (!can('debtOptimizer'))
    return (
      <ToolLock
        feature="debtOptimizer"
        title="Debt Payoff Optimizer"
        description="Compare avalanche and snowball repayment plans with estimated timelines, interest and payoff order."
        icon={CreditCard}
      />
    );

  return (
    <section className="panel space-y-4">
      <ToolHeader
        icon={CreditCard}
        title="Debt Payoff Optimizer"
        description="Compare highest-APR and smallest-balance repayment plans for your recorded debts."
        badge={<ToolBadge>Pro</ToolBadge>}
      />

      {!outstanding.length ? (
        <p className="hint">
          No outstanding debt principal recorded.{' '}
          <Link href="/dashboard/plan?view=debts" className="font-semibold text-primary hover:underline">
            Open the debt manager →
          </Link>
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-6">
            <label className="entry max-w-xs">
              Monthly debt payment ({f.accounts[0]?.currency || 'base currency'})
              <input
                className="field"
                type="number"
                min="0"
                step="10"
                inputMode="decimal"
                value={custom ? paymentInput : String(suggested)}
                onChange={(event) => {
                  setCustom(true);
                  setPaymentInput(event.target.value);
                }}
              />
              <span className="text-xs font-normal text-muted-foreground">
                Suggested {money(suggested)} (about 2% of outstanding principal). Use your real minimums plus
                any extra.
              </span>
            </label>
            <div className="pb-1">
              <p className="text-xs text-muted-foreground">Outstanding principal</p>
              <strong className="text-xl">{money(f.liabilities)}</strong>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {strategies.map((strategy) => (
              <StrategyCard
                key={strategy.id}
                result={results[strategy.id]}
                label={strategy.label}
                hint={strategy.hint}
                money={money}
              />
            ))}
          </div>

          {avalanche.feasible && snowball.feasible && (
            <p className="rounded-2xl bg-accent/60 px-3.5 py-2.5 text-xs text-accent-foreground">
              {Math.abs(snowball.totalInterest - avalanche.totalInterest) < 0.01
                ? 'Both strategies cost the same in this model.'
                : snowball.totalInterest > avalanche.totalInterest
                  ? `Avalanche saves ${money(snowball.totalInterest - avalanche.totalInterest)} in interest compared with snowball.`
                  : `Snowball saves ${money(avalanche.totalInterest - snowball.totalInterest)} in interest compared with avalanche.`}
            </p>
          )}

          <p className="hint">
            Simple model: fixed monthly payment split across debts in strategy order, constant APRs and no
            new borrowing. Interest is charged monthly on the remaining balance. It excludes fees and is an
            estimate, not a payoff quote.
          </p>
        </>
      )}
    </section>
  );
}

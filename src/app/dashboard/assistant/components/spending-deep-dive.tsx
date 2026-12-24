'use client';

import Link from 'next/link';
import { format, parseISO, subMonths } from 'date-fns';
import { ChartNoAxesCombined, TrendingDown, TrendingUp } from 'lucide-react';
import { useWorkspace } from '@/app/dashboard/workspace';
import { dateKey } from '@/lib/finance';
import { buildSpendingTrends } from '@/lib/planning';
import { ToolBadge, ToolHeader, ToolLock } from './tool-shell';

export function SpendingDeepDive() {
  const { f, month, money, can } = useWorkspace();
  const locked = !can('deepDive');
  const previousMonth = format(subMonths(parseISO(month + '-01'), 1), 'yyyy-MM');
  const previousRows = f.posted.filter((t) => dateKey(t.date).startsWith(previousMonth));
  const trends = buildSpendingTrends(f.rows, previousRows);
  const totalCurrent = trends.reduce((acc, row) => acc + row.current, 0);
  const totalPrevious = trends.reduce((acc, row) => acc + row.previous, 0);
  const totalChange = totalCurrent - totalPrevious;
  const totalPercent = totalPrevious > 0 ? (totalChange / totalPrevious) * 100 : null;
  const visible = trends.filter((row) => row.current > 0 || row.previous > 0).slice(0, 7);
  const max = Math.max(1, ...visible.map((row) => Math.max(row.current, row.previous)));

  if (locked)
    return (
      <ToolLock
        feature="deepDive"
        title="Spending Deep Dive"
        description="Compare category spending month over month, spot the biggest increases and see where your money moved."
        icon={ChartNoAxesCombined}
      />
    );

  return (
    <section className="panel space-y-4">
      <ToolHeader
        icon={ChartNoAxesCombined}
        title="Spending Deep Dive"
        description="Category changes compared with the previous month."
        badge={<ToolBadge>Plus</ToolBadge>}
      />

      {!visible.length ? (
        <p className="hint">
          No posted expenses for {month} or {previousMonth}.{' '}
          <Link href="/dashboard/transactions" className="font-semibold text-primary hover:underline">
            Add transactions →
          </Link>
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-1 rounded-2xl bg-muted/50 px-4 py-3">
            <div>
              <p className="text-xs text-muted-foreground">{month} expenses</p>
              <strong className="text-xl">{money(totalCurrent)}</strong>
            </div>
            <p className="pb-1 text-xs text-muted-foreground">
              Previous month {money(totalPrevious)}
              {totalPercent != null && (
                <span
                  className={
                    totalChange > 0
                      ? 'ml-1.5 font-semibold text-orange-600 dark:text-orange-400'
                      : totalChange < 0
                        ? 'ml-1.5 font-semibold text-emerald-700 dark:text-emerald-400'
                        : 'ml-1.5 font-semibold'
                  }
                >
                  {totalChange > 0 ? '+' : ''}
                  {totalPercent.toFixed(1)}%
                </span>
              )}
            </p>
          </div>
          <div className="space-y-3">
            {visible.map((row) => {
              const up = row.change > 0;
              const down = row.change < 0;
              return (
                <div key={row.category}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <b className="truncate">{row.category}</b>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span>{money(row.current)}</span>
                      {(up || down) && (
                        <span
                          className={
                            up
                              ? 'inline-flex items-center gap-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400'
                              : 'inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400'
                          }
                        >
                          {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {money(Math.abs(row.change))}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(2, (row.current / max) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Previous {money(row.previous)}
                    {row.percent != null
                      ? ` · ${row.percent > 0 ? '+' : ''}${row.percent.toFixed(0)}%`
                      : row.current > 0
                        ? ' · New this month'
                        : ''}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="hint">Based on posted expenses in the selected month and the month before it.</p>
        </>
      )}
    </section>
  );
}

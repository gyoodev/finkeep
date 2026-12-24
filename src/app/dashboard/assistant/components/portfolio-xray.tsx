'use client';

import Link from 'next/link';
import { PieChart } from 'lucide-react';
import { useAssetPrices } from '@/context/asset-price-context';
import { useWorkspace } from '@/app/dashboard/workspace';
import { buildPortfolioXray } from '@/lib/planning';
import { ToolBadge, ToolHeader, ToolLock } from './tool-shell';

const labels: Record<string, string> = {
  stock: 'Stocks',
  crypto: 'Crypto',
  metal: 'Metals',
};

export function PortfolioXray() {
  const { f, data, money, can } = useWorkspace();
  const { prices } = useAssetPrices();
  const locked = !can('portfolioXray');
  const xray = buildPortfolioXray(data.investments || [], prices, f.today);

  if (locked)
    return (
      <ToolLock
        feature="portfolioXray"
        title="Portfolio X-ray"
        description="Inspect allocation by asset class, position concentration, quote coverage and reference values for your holdings."
        icon={PieChart}
      />
    );

  return (
    <section className="panel space-y-4">
      <ToolHeader
        icon={PieChart}
        title="Portfolio X-ray"
        description="Allocation, concentration and quote coverage at purchase cost."
        badge={<ToolBadge>Pro</ToolBadge>}
      />

      {!xray.holdings.length ? (
        <p className="hint">
          No holdings yet.{' '}
          <Link href="/dashboard/investments" className="font-semibold text-primary hover:underline">
            Add investments →
          </Link>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Cost basis</p>
              <b className="mt-0.5 block truncate text-sm sm:text-base">{money(xray.totalCost)}</b>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Reference value</p>
              <b className="mt-0.5 block truncate text-sm sm:text-base">
                {xray.referenceValue != null ? money(xray.referenceValue) : '—'}
              </b>
            </div>
            <div className="rounded-2xl bg-muted/50 p-3">
              <p className="text-[11px] text-muted-foreground">Quote coverage</p>
              <b className="mt-0.5 block truncate text-sm sm:text-base">
                {Math.round(xray.quoteCoverage * 100)}%
              </b>
            </div>
          </div>

          <div className="space-y-2.5">
            {xray.allocations.map((row) => (
              <div key={row.type}>
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <b>{labels[row.type] || row.type}</b>
                    <span className="text-xs text-muted-foreground">
                      {(row.share * 100).toFixed(1)}%
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {row.referenceValue != null ? money(row.referenceValue) : 'Quotes missing'}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(2, row.share * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {xray.topHolding && (
            <p className="rounded-2xl bg-accent/60 px-3.5 py-2.5 text-xs text-accent-foreground">
              Largest position: <b>{xray.topHolding.symbol}</b> ·{' '}
              {(xray.topHolding.weight * 100).toFixed(1)}% of cost basis
              {xray.topHolding.weight >= 0.5 ? ' — concentrated in a single holding.' : '.'}
            </p>
          )}

          <div className="divide-y text-sm">
            {xray.holdings.slice(0, 5).map((holding) => (
              <div key={holding.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <b className="block truncate">{holding.symbol}</b>
                  <span className="text-xs capitalize text-muted-foreground">
                    {holding.type} · {(holding.weight * 100).toFixed(1)}%
                  </span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  <b className="block">{money(holding.cost)}</b>
                  <span className="text-muted-foreground">
                    {holding.referenceValue != null ? money(holding.referenceValue) : 'No quote'}
                  </span>
                </span>
              </div>
            ))}
          </div>

          {!!xray.unpricedSymbols.length && (
            <p className="hint">
              Missing quotes: {xray.unpricedSymbols.slice(0, 6).join(', ')}
              {xray.unpricedSymbols.length > 6 ? '…' : ''}
            </p>
          )}
          <p className="hint">
            Cost basis uses purchase prices. Reference values use stored quotes and may be stale; no currency
            conversion is applied.
          </p>
        </>
      )}
    </section>
  );
}

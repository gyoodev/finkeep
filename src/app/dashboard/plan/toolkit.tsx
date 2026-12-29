'use client';

import type { UltraView } from '@/lib/ultra-catalog';
import { ultraCatalog } from '@/lib/ultra-catalog';
import { useWorkspace } from '../workspace';
import { Insights } from './toolkit/insights';
import { Portfolio, Planner } from './toolkit/planners';
import { Ledger, Invoice } from './toolkit/records';
import { Household, Vault } from './toolkit/private';

export default function UltraToolkit({ view }: { view: UltraView }) {
  const { hidden, can, month, currency } = useWorkspace();
  if (!can('ultraToolkit')) return null;
  if (hidden) return <p className="panel">Reveal dashboard amounts to use this tool.</p>;
  if (ultraCatalog[view][2] === 'aiAssistant') return <Insights key={month} view={view} />;
  switch (view) {
    case 'risk':
    case 'rebalance':
      return <Portfolio view={view} />;
    case 'business':
    case 'fx':
    case 'dividends':
    case 'events':
    case 'challenge':
      return <Ledger key={currency} view={view} />;
    case 'household':
      return <Household />;
    case 'vault':
      return <Vault />;
    case 'invoice':
      return <Invoice />;
    default:
      return <Planner key={`${month}-${currency}`} view={view} />;
  }
}

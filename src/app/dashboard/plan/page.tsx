'use client';
import { useSearchParams } from 'next/navigation';
import { groups, plan } from '@/components/main-nav';
import { Manager } from './manager';
import { CalendarView, Reports, Worth, Calculators } from './analysis';
import { Capture } from './capture';
import type { Kind } from '@/lib/finance';

export default function PlanPage() {
  const view = useSearchParams().get('view') || 'accounts';
  const title = Object.values(groups)
    .flat()
    .find((i) => i.href === plan(view))?.label;
  const tools: Record<string, React.ReactNode> = {
    calendar: <CalendarView />,
    reports: <Reports />,
    worth: <Worth />,
    calculators: <Calculators />,
    scan: <Capture />,
  };
  return (
    <div key={view} className="space-y-5">
      <h1>{title || 'Tool unavailable'}</h1>
      {title && (tools[view] || <Manager kind={view as Kind} />)}
    </div>
  );
}

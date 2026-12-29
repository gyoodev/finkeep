'use client';
import { useSearchParams } from 'next/navigation';
import { groups, plan } from '@/components/main-nav';
import { ToolGate } from '@/components/tool-gate';
import { toolForPlanView } from '@/lib/app-settings';
import { Manager } from './manager';
import { CalendarView, Reports, Worth, Calculators, ScenarioLab } from './analysis';
import { useWorkspace } from '../workspace';
import { GoalRoadmap } from '../assistant/components/goal-roadmap';
import { SpendingDeepDive } from '../assistant/components/spending-deep-dive';
import { PortfolioXray } from '../assistant/components/portfolio-xray';
import { DebtOptimizer } from '../assistant/components/debt-optimizer';
import { AdvisorReport } from '../assistant/components/advisor-report';
import { ToolLock } from '../assistant/components/tool-shell';
import { LockKeyhole } from 'lucide-react';
import { Capture } from './capture';
import { CashRunway, InvestmentGrowth } from './ultra';
import { isUltraView } from '@/lib/ultra-catalog';
import dynamic from 'next/dynamic';
import type { Kind } from '@/lib/finance';

const UltraToolkit = dynamic(() => import('./toolkit'), { loading: () => <p role="status">Loading tool…</p> });

export default function PlanPage() {
  const view = useSearchParams().get('view') || 'accounts';
  const { can, subscription } = useWorkspace();
  const item = Object.values(groups)
    .flat()
    .find((i) => i.href === plan(view));
  const tools: Record<string, React.ReactNode> = {
    calendar: <CalendarView />,
    reports: <Reports />,
    worth: <Worth />,
    calculators: <Calculators />,
    scan: <Capture />,
    forecasts: <ScenarioLab />,
    goalRoadmap: <GoalRoadmap />,
    deepDive: <SpendingDeepDive />,
    portfolioXray: <PortfolioXray />,
    debtOptimizer: <DebtOptimizer />,
    advisorReport: <AdvisorReport />,
    customReporting: <Reports custom />,
    runway: <CashRunway />,
    growth: <InvestmentGrowth />,
  };
  return (
    <ToolGate tool={toolForPlanView(view)}>
      <div key={view} className="space-y-5">
        <h1>{item?.label || 'Tool unavailable'}</h1>
        {item?.feature && !can(item.feature) ? (
          subscription.isLoading ? <p role="status">Checking your plan…</p> :
          <ToolLock feature={item.feature} icon={LockKeyhole} title="Plan upgrade required"
            description={`Your current plan doesn’t include ${item.label}.`} />
        ) : item && (isUltraView(view) ? <UltraToolkit view={view} /> : tools[view] || <Manager kind={view as Kind} />)}
      </div>
    </ToolGate>
  );
}

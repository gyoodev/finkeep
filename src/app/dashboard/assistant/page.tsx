import Link from 'next/link';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { AssistantChat } from '@/components/assistant-chat';
import { ToolGate } from '@/components/tool-gate';
import { Capture } from '../plan/capture';
import { BudgetPlanner } from './components/budget-planner';
import { InvestmentSuggester } from './components/investment-suggester';
import { SpendingSummarizer } from './components/spending-summarizer';
import { GoalRoadmap } from './components/goal-roadmap';
import { SpendingDeepDive } from './components/spending-deep-dive';
import { PortfolioXray } from './components/portfolio-xray';
import { DebtOptimizer } from './components/debt-optimizer';
import { AdvisorReport } from './components/advisor-report';

export default function AssistantPage() {
  return (
    <ToolGate tool="aiAssistant">
      <div className="assistant-page space-y-5">
      <div className="line flex-wrap items-end no-print">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            <Sparkles size={13} /> FinKeep AI workspace
          </span>
          <h1 className="mt-3">FinKeep Assistant</h1>
          <p className="hint mt-1 max-w-2xl">
            Ask about your numbers, plan ahead with Pro tools and review your wealth with Ultra analysis.
            Everything is grounded in your recorded data.
          </p>
        </div>
        <Link
          href="/dashboard/pricing"
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          Plans &amp; pricing <ArrowUpRight size={15} />
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:items-start">
        <div className="no-print">
          <AssistantChat />
        </div>
        <div className="space-y-5">
          <div className="no-print">
            <Capture />
          </div>
          <div className="no-print">
            <GoalRoadmap />
          </div>
          <AdvisorReport />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 no-print">
        <SpendingDeepDive />
        <PortfolioXray />
      </div>
      <div className="no-print">
        <DebtOptimizer />
      </div>

      <details className="panel no-print">
        <summary className="cursor-pointer font-semibold">
          Classic assistant forms
          <span className="hint ml-2 hidden font-normal sm:inline">
            Budget planner, investment suggestions and spending summary
          </span>
        </summary>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <BudgetPlanner />
          <InvestmentSuggester />
        </div>
        <div className="mt-6">
          <SpendingSummarizer />
        </div>
      </details>
      </div>
    </ToolGate>
  );
}

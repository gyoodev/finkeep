'use client';

import Link from 'next/link';
import { CheckCircle2, Target, TriangleAlert } from 'lucide-react';
import { useWorkspace } from '@/app/dashboard/workspace';
import { Progress } from '@/components/ui/progress';
import { buildGoalRoadmap } from '@/lib/planning';
import { ToolBadge, ToolHeader, ToolLock } from './tool-shell';

export function GoalRoadmap() {
  const { f, money, can } = useWorkspace();
  const locked = !can('goalRoadmap');
  const roadmap = buildGoalRoadmap(f.goals, f.today);
  const totalMonthly = roadmap.reduce((acc, goal) => acc + (goal.requiredMonthly ?? 0), 0);
  const monthlyNet = f.stats.income - f.stats.expenses;

  if (locked)
    return (
      <ToolLock
        feature="goalRoadmap"
        title="Goal Roadmap"
        description="See how much you need to set aside each month to reach every savings goal on time, and whether your current cash flow can carry it."
        icon={Target}
      />
    );

  return (
    <section className="panel space-y-4">
      <ToolHeader
        icon={Target}
        title="Goal Roadmap"
        description="Monthly saving needed to hit each target date, based on your recorded progress."
        badge={<ToolBadge>Plus</ToolBadge>}
      />

      {!roadmap.length ? (
        <p className="hint">
          No savings goals yet.{' '}
          <Link href="/dashboard/plan?view=goals" className="font-semibold text-primary hover:underline">
            Create your first goal →
          </Link>
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {roadmap.map((goal) => (
              <article key={goal.id} className="space-y-2 rounded-2xl border bg-background p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <b className="block truncate text-sm">{goal.name}</b>
                    <span className="text-xs text-muted-foreground">
                      Target {goal.targetDate || 'not set'}
                    </span>
                  </div>
                  {goal.remaining === 0 ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                      <CheckCircle2 size={11} /> Funded
                    </span>
                  ) : goal.overdue ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
                      <TriangleAlert size={11} /> Past due
                    </span>
                  ) : goal.monthsLeft != null ? (
                    <span className="shrink-0 text-xs font-semibold text-primary">
                      {goal.monthsLeft} mo left
                    </span>
                  ) : null}
                </div>
                <Progress value={goal.progress} />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">
                    {money(goal.saved)} / {money(goal.target)}
                  </span>
                  <b>
                    {goal.remaining === 0
                      ? 'Complete'
                      : goal.requiredMonthly != null
                        ? `${money(goal.requiredMonthly)}/mo`
                        : 'Set a target date'}
                  </b>
                </div>
              </article>
            ))}
          </div>
          <div className="rounded-2xl bg-accent/60 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Total needed each month <b>{money(totalMonthly)}</b>
              </span>
              <span className="text-xs text-accent-foreground/80">
                Selected-month net cash flow {money(monthlyNet)}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {totalMonthly === 0
                ? 'Every goal is fully funded.'
                : f.stats.income <= 0
                  ? 'Record income for this month to compare these contributions with your cash flow. Target dates drive the monthly amounts.'
                  : monthlyNet >= totalMonthly
                    ? 'Your recorded monthly net covers the full roadmap. Treat this as a planning estimate.'
                    : `Your recorded monthly net is short by ${money(totalMonthly - monthlyNet)}. Consider a later target date or lower spending.`}
            </p>
          </div>
        </>
      )}
    </section>
  );
}

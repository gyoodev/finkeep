'use client';

import Link from 'next/link';
import { ArrowUpRight, Lock, type LucideIcon } from 'lucide-react';
import { FEATURE_MIN_PLAN, planName, type PlanFeature } from '@/lib/plans';
import { cn } from '@/lib/utils';

export function ToolBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-foreground',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ToolHeader({
  icon: Icon,
  title,
  description,
  badge,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="metric-icon shrink-0">
          <Icon />
        </span>
        <div className="min-w-0">
          <h2>{title}</h2>
          <p className="hint mt-1">{description}</p>
        </div>
      </div>
      {badge}
    </div>
  );
}

export function ToolLock({
  feature,
  title,
  description,
  icon: Icon,
}: {
  feature: PlanFeature;
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  const required = FEATURE_MIN_PLAN[feature];
  return (
    <section className="panel relative overflow-hidden border-dashed">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-accent/70 blur-2xl"
      />
      <div className="relative flex items-start gap-4">
        <span className="metric-icon shrink-0 bg-muted text-muted-foreground">
          <Icon />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2>{title}</h2>
            <ToolBadge>{planName(required)}</ToolBadge>
          </div>
          <p className="hint mt-1">{description}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Lock size={13} /> Unlock this tool with FinKeep {planName(required)}
          </p>
          <div className="mt-3">
            <Link
              href="/dashboard/pricing"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              View {planName(required)} <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

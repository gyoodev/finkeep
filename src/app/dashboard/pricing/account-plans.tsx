'use client';
import { useEffect, useState } from 'react';
import { Plans } from '@/components/plans';
import { resolveSubscriptionPlan } from '@/lib/plans';
import { useWorkspace } from '../workspace';
export function AccountPlans() {
  const { subscription, offline } = useWorkspace();
  const { expiresAt, startedAt, interval, periodMonths } = subscription.data ?? {};
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!expiresAt || !(Date.parse(expiresAt) > now)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(60_000, Date.parse(expiresAt) - now));
    return () => window.clearTimeout(timer);
  }, [expiresAt, now]);
  // Use the stored subscription rather than the admin feature-gating override,
  // so administrators can still see their real billing state and check out.
  const account = subscription.isLoading
    ? 'loading'
    : subscription.error
      ? 'error'
      : resolveSubscriptionPlan(subscription.data);
  return (
    <Plans
      account={account}
      status={subscription.data?.status}
      expiresAt={expiresAt}
      startedAt={startedAt}
      periodMonths={periodMonths ?? (interval === 'year' ? 12 : interval === 'month' ? 1 : undefined)}
      offline={offline}
    />
  );
}

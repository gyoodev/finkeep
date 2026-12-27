'use client';
import { Plans } from '@/components/plans';
import { resolveSubscriptionPlan } from '@/lib/plans';
import { useWorkspace } from '../workspace';
export function AccountPlans() {
  const { subscription, offline } = useWorkspace();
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
      expiresAt={subscription.data?.expiresAt}
      offline={offline}
    />
  );
}

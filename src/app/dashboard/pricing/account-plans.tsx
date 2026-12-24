'use client';
import { Plans } from '@/components/plans';
import { useWorkspace } from '../workspace';
export function AccountPlans() {
  const { subscription, plan, offline } = useWorkspace();
  const account = subscription.isLoading ? 'loading' : subscription.error ? 'error' : plan;
  return <Plans account={account} status={subscription.data?.status} offline={offline} />;
}

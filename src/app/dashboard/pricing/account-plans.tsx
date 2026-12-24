'use client';
import {Plans} from '@/components/plans';
import {useWorkspace} from '../workspace';
export function AccountPlans(){
  const {subscription,pro,offline}=useWorkspace();
  return <Plans account={subscription.isLoading?'loading':subscription.error?'error':pro?'pro':'free'}
   status={subscription.data?.status} offline={offline}/>;
}

import {Plans} from '@/components/plans';
import {AccountPlans} from './account-plans';

export const metadata={title:'My plan & billing | FinKeep'};
export default function PricingPage(){
  return process.env.NEXT_PUBLIC_BILLING==='true'?<AccountPlans/>:<Plans account="included"/>;
}


'use client';
import { OverviewCards } from './components/overview-cards';
import { CashFlowChart } from './components/cash-flow-chart';
import { SpendingByCategoryChart } from './components/spending-by-category-chart';
import { RecentTransactions } from './components/recent-transactions';
import { useUser } from '@/firebase';
import { MOCK_USER } from '@/lib/data';

export default function DashboardPage() {
  const { user } = useUser();
  const displayName = user?.displayName || MOCK_USER.name;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
        Welcome Back, {displayName ? displayName.split(' ')[0] : 'User'}!
      </h1>

      <OverviewCards />

      <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-7">
        <div className="xl:col-span-4">
          <CashFlowChart />
        </div>
        <div className="xl:col-span-3">
          <SpendingByCategoryChart />
        </div>
      </div>
      
      <RecentTransactions />
    </div>
  );
}

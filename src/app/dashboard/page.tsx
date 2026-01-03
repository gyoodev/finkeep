
'use client';
import { OverviewCards } from './components/overview-cards';
import { CashFlowChart } from './components/cash-flow-chart';
import { SpendingByCategoryChart } from './components/spending-by-category-chart';
import { RecentTransactions } from './components/recent-transactions';
import { WelcomeBox } from './components/welcome-box';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <WelcomeBox />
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

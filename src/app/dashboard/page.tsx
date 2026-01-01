import { OverviewCards } from './components/overview-cards';
import { CashFlowChart } from './components/cash-flow-chart';
import { SpendingByCategoryChart } from './components/spending-by-category-chart';
import { RecentTransactions } from './components/recent-transactions';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
        Welcome Back, Sofia!
      </h1>

      <OverviewCards />

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        <div className="lg:col-span-4">
          <CashFlowChart />
        </div>
        <div className="lg:col-span-3">
          <SpendingByCategoryChart />
        </div>
      </div>
      
      <RecentTransactions />
    </div>
  );
}

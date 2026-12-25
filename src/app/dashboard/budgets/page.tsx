'use client';
import { DatabaseZap } from "lucide-react";
import { BudgetCard } from "./components/budget-card";
import { useData } from "@/context/data-context";
import { AddBudgetSheet } from "./components/add-budget-sheet";
import { useMemo } from "react";
import {useWorkspace} from '../workspace'
import { ToolGate } from '@/components/tool-gate';
import { PLAN_LIMITS } from '@/lib/plans';

export default function BudgetsPage() {
  const { userData, isLoading } = useData();
  const {f,month,plus}=useWorkspace()
  
  const budgetItems = useMemo(() => {
    if (!userData.budgets) return [];
    return [...f.spending(month),...userData.budgets.filter(b=>b.isCompleted)].sort((a, b) => {
        if (a.isCompleted && !b.isCompleted) return 1;
        if (!a.isCompleted && b.isCompleted) return -1;
        return 0;
    });
  }, [userData.budgets,f,month]);


  return (
    <ToolGate tool="budgets">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Budgets</h1>
            <p className="text-muted-foreground">
                {month} · Active budgets show recorded expenses by category. Prior manual funding remains in History.
            </p>
        </div>
        {plus||budgetItems.length<PLAN_LIMITS.free.budgets?<AddBudgetSheet />:<a className="text-sm font-semibold text-primary hover:underline" href="/dashboard/pricing">Upgrade to Pro for unlimited budgets</a>}
      </div>

        {isLoading ? (
             <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 bg-muted rounded-lg animate-pulse" />)}
            </div>
        ) : !budgetItems || budgetItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2 text-center border-2 border-dashed rounded-lg">
                <DatabaseZap className="h-8 w-8 text-muted-foreground" />
                <span className="text-muted-foreground">Add a category budget to start tracking expenses.</span>
            </div>
        ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {budgetItems?.map((item) => (
                    <BudgetCard key={item.id} budget={item} />
                ))}
            </div>
        )}
    </div>
    </ToolGate>
  );
}

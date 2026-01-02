'use client';
import { DatabaseZap } from "lucide-react";
import { BudgetCard } from "./components/budget-card";
import { useData } from "@/context/data-context";
import { AddBudgetSheet } from "./components/add-budget-sheet";
import { useMemo } from "react";

export default function BudgetsPage() {
  const { userData, isLoading } = useData();
  
  const budgetItems = useMemo(() => {
    if (!userData.budgets) return [];
    return [...userData.budgets].sort((a, b) => {
        if (a.isCompleted && !b.isCompleted) return 1;
        if (!a.isCompleted && b.isCompleted) return -1;
        return 0;
    });
  }, [userData.budgets]);


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Budgets</h1>
            <p className="text-muted-foreground">
                Manage your monthly budgets and track your spending.
            </p>
        </div>
        <AddBudgetSheet />
      </div>

        {isLoading ? (
             <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 bg-muted rounded-lg animate-pulse" />)}
            </div>
        ) : !budgetItems || budgetItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-2 text-center border-2 border-dashed rounded-lg">
                <DatabaseZap className="h-8 w-8 text-muted-foreground" />
                <span className="text-muted-foreground">Nothing found in the database.</span>
            </div>
        ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {budgetItems?.map((item) => (
                    <BudgetCard key={item.id} budget={item} />
                ))}
            </div>
        )}
    </div>
  );
}

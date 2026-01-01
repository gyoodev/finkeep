
'use client';
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { BudgetCard } from "./components/budget-card";
import { useCollection, useUser, useMemoFirebase, useFirestore } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { Budget } from "@/lib/types";

export default function BudgetsPage() {
  const { user } = useUser();
  const { firestore } = useFirestore();

  const budgetsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(
      collection(firestore, `users/${user.uid}/userProfiles/${user.uid}/budgets`)
    );
  }, [firestore, user]);

  const { data: budgetItems, isLoading } = useCollection<Budget>(budgetsQuery);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Budgets</h1>
            <p className="text-muted-foreground">
                Manage your monthly budgets and track your spending.
            </p>
        </div>
        <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            New Budget
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isLoading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 bg-muted rounded-lg animate-pulse" />)}
        {!isLoading && budgetItems?.map((item) => (
            <BudgetCard key={item.id} budget={item} />
        ))}
         {!isLoading && (!budgetItems || budgetItems.length === 0) && (
            <p className="text-muted-foreground col-span-full text-center">No budgets found.</p>
         )}
      </div>
    </div>
  );
}

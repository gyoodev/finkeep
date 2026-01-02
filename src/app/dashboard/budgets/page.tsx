'use client';
import { Button } from "@/components/ui/button";
import { PlusCircle, DatabaseZap } from "lucide-react";
import { BudgetCard } from "./components/budget-card";
import { useLiveCollection, useUser, useMemoFirebase, useFirestore } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { Budget } from "@/lib/types";

export default function BudgetsPage() {
  const { user } = useUser();
  const { firestore } = useFirestore();

  const budgetsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(
      collection(firestore, "users", user.uid, "budgets")
    );
  }, [firestore, user]);

  const { data: budgetItems, isLoading } = useLiveCollection<Budget>(budgetsQuery);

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

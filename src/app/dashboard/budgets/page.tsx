import { Button } from "@/components/ui/button";
import { budgetItems } from "@/lib/data";
import { PlusCircle } from "lucide-react";
import { BudgetCard } from "./components/budget-card";

export default function BudgetsPage() {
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
        {budgetItems.map((item) => (
            <BudgetCard key={item.id} budget={item} />
        ))}
      </div>
    </div>
  );
}

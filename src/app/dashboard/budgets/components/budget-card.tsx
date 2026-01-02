
'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { Budget } from "@/lib/types";
import { useData } from "@/context/data-context";
import { UpdateBudgetSheet } from "./update-budget-sheet";

interface BudgetCardProps {
    budget: Budget;
}

export function BudgetCard({ budget }: BudgetCardProps) {
    const { userData } = useData();
    const currency = userData.userProfile?.currency || 'USD';
    const progress = budget.allocated > 0 ? (budget.spent / budget.allocated) * 100 : 0;
    
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
        }).format(amount);
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                <div className="flex items-center space-x-3">
                    <div className="p-2 bg-muted rounded-full">
                        <budget.icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <CardTitle className="text-lg font-semibold">{budget.category}</CardTitle>
                </div>
                <UpdateBudgetSheet budget={budget} />
            </CardHeader>
            <CardContent>
                <div className="space-y-2">
                    <Progress value={progress} />
                    <div className="flex justify-between text-sm text-muted-foreground">
                        <span>{formatCurrency(budget.spent)}</span>
                        <span>{formatCurrency(budget.allocated)}</span>
                    </div>
                    <p className="text-sm font-medium">
                        {budget.allocated - budget.spent >= 0 
                            ? `${formatCurrency(budget.allocated - budget.spent)} left`
                            : `${formatCurrency(Math.abs(budget.allocated - budget.spent))} over budget`
                        }
                    </p>
                </div>
            </CardContent>
        </Card>
    )
}

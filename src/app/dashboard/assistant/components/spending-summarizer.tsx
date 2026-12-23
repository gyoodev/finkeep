'use client';
import {authenticatedFetch} from '@/lib/api';
import {useWorkspace} from '../../workspace';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AssistantCard } from './assistant-card';
import { PieChart, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/data-context';
import type { SummarizeSpendingHabitsInput, SummarizeSpendingHabitsOutput } from '@/ai/flows/summarize-spending-habits';

export function SpendingSummarizer() {
  const {f}=useWorkspace()
  const [state, setState] = useState<{ message: string | null; error: string | null }>({
    message: null,
    error: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const { userData, isLoading: isDataLoading } = useData();

  const handleSummarize = async () => {
    if (!userData.userProfile || !userData.transactions) {
      setState({ message: null, error: "User data not available to generate a summary." });
      return;
    }
    
    setIsLoading(true);
    setState({ message: null, error: null });

    try {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        
        const monthlyTransactions = f.rows;

        const categoryExpenses: Record<string, number> = {};
        let totalExpenses = 0;

        monthlyTransactions.forEach(transaction => {
            if (transaction.type === 'Expense') {
                totalExpenses += transaction.amount;
                if (categoryExpenses[transaction.category]) {
                    categoryExpenses[transaction.category] += transaction.amount;
                } else {
                    categoryExpenses[transaction.category] = transaction.amount;
                }
            }
        });

        const input: SummarizeSpendingHabitsInput = {
            monthlyIncome: f.stats.income,
            period: 'Selected month in '+userData.userProfile.currency,
            totalExpenses,
            categoryExpenses,
        };

        const response = await authenticatedFetch('/api/genkit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flow: 'summarizeSpendingHabits', input }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to get spending summary.');
        }

        const result: SummarizeSpendingHabitsOutput = await response.json();

        setState({ message: result.spendingSummary, error: null });
    } catch (e: any) {
        console.error("Error summarizing spending:", e);
        setState({ message: null, error: e.message || "Failed to get spending summary." });
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <AssistantCard
      title="Spending Habits Summary"
      description="Get an AI-powered summary of spending for the selected month."
      icon={<PieChart className="h-6 w-6 text-muted-foreground" />}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
            Click the button to get a summary of your spending habits based on your recent transactions.
        </p>
        <Button onClick={handleSummarize} disabled={isLoading || isDataLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Summarize My Spending
        </Button>
      </div>

      {state.message && (
        <Card className="mt-4 bg-muted/50">
            <CardContent className="p-4">
                <p className="text-sm whitespace-pre-wrap">{state.message}</p>
            </CardContent>
        </Card>
      )}
      {state.error && <p className="mt-4 text-sm text-destructive">{state.error}</p>}
    </AssistantCard>
  );
}

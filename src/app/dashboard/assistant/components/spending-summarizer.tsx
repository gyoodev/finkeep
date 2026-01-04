
'use client';
import { useState } from 'react';
import { getSpendingSummary } from '../actions';
import { Button } from '@/components/ui/button';
import { AssistantCard } from './assistant-card';
import { PieChart, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/data-context';

export function SpendingSummarizer() {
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

    const result = await getSpendingSummary(
      userData.userProfile.monthlySalary,
      userData.transactions
    );

    setState(result);
    setIsLoading(false);
  };

  return (
    <AssistantCard
      title="Spending Habits Summary"
      description="Get an AI-powered summary of your spending for the current month."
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

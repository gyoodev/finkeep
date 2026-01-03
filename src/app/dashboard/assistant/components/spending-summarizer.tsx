'use client';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { handleSummarizeSpending } from '../actions';
import { Button } from '@/components/ui/button';
import { AssistantCard } from './assistant-card';
import { PieChart, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

const initialState = {
  message: null,
  error: null,
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      Summarize My Spending
    </Button>
  );
}

export function SpendingSummarizer() {
  const [state, formAction] = useActionState(handleSummarizeSpending, initialState);

  return (
    <AssistantCard
      title="Spending Habits Summary"
      description="Get an AI-powered summary of your spending for the current month."
      icon={<PieChart className="h-6 w-6 text-muted-foreground" />}
    >
      <form action={formAction} className="space-y-4">
        <p className="text-sm text-muted-foreground">
            Click the button to get a summary of your spending habits based on your recent transactions.
        </p>
        <SubmitButton />
      </form>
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

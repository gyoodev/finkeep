'use client';
import {authenticatedFetch} from '@/lib/api';
import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AssistantCard } from './assistant-card';
import { Lightbulb, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/data-context';
import type { GetInvestmentSuggestionsInput, GetInvestmentSuggestionsOutput } from '@/ai/flows/get-investment-suggestions';


export function InvestmentSuggester() {
  const [state, setState] = useState<{ message: string | null; error: string | null }>({
    message: null,
    error: null,
  });
  const [isPending, setIsPending] = useState(false);
  const { userData } = useData();
  const user = userData.userProfile;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsPending(true);
    setState({ message: null, error: null });
    
    const formData = new FormData(event.currentTarget);
    try {
        const input: GetInvestmentSuggestionsInput = {
            savingsGoals: formData.get('savingsGoals') as string,
            riskTolerance: formData.get('riskTolerance') as string,
            monthlyBudget: Number(formData.get('monthlyBudget')),
            currentSavings: Number(formData.get('currentSavings')),
        };
        
        const response = await authenticatedFetch('/api/genkit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flow: 'getInvestmentSuggestions', input }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to get investment suggestions.');
        }

        const result: GetInvestmentSuggestionsOutput = await response.json();
        setState({ message: result.investmentSuggestions, error: null });
    } catch (e: any) {
        setState({ message: null, error: e.message || "An unexpected error occurred." });
    } finally {
        setIsPending(false);
    }
  };

  if (!user) return null;

  return (
    <AssistantCard
      title="Investment Suggestions"
      description="Discover investment opportunities based on your profile."
      icon={<Lightbulb className="h-6 w-6 text-muted-foreground" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="savingsGoals">Savings Goals</Label>
          <Textarea name="savingsGoals" id="savingsGoals" placeholder="e.g. Retirement, buying a house." required />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className='space-y-2'>
                <Label htmlFor="monthlyBudget">Investment Budget ({user.currency})</Label>
                <Input name="monthlyBudget" id="monthlyBudget" type="number" placeholder='500' required />
            </div>
            <div className='space-y-2'>
                <Label htmlFor="currentSavings">Current Savings ({user.currency})</Label>
                <Input name="currentSavings" id="currentSavings" type="number" placeholder='10000' required />
            </div>
        </div>
        <div className="space-y-2">
            <Label htmlFor="riskTolerance">Risk Tolerance</Label>
            <Select name="riskTolerance" defaultValue={user.riskTolerance}>
                <SelectTrigger>
                    <SelectValue placeholder="Select risk level" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="Low">Low</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                </SelectContent>
            </Select>
        </div>
        
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Get Suggestions
        </Button>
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

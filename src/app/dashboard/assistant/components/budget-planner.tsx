'use client';
import {authenticatedFetch} from '@/lib/api';
import {useWorkspace} from '../../workspace';
import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AssistantCard } from './assistant-card';
import { FileText, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/data-context';
import type { GenerateBudgetPlanInput, GenerateBudgetPlanOutput } from '@/ai/flows/generate-budget-plan';


export function BudgetPlanner() {
  const {f}=useWorkspace()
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
        const input: GenerateBudgetPlanInput = {
            income: Number(formData.get('income')),
            expenses: Number(formData.get('expenses')),
            savingsGoals: formData.get('savingsGoals') as string,
            riskTolerance: formData.get('riskTolerance') as string,
            currency: formData.get('currency') as string,
        };

        const response = await authenticatedFetch('/api/genkit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ flow: 'generateBudgetPlan', input }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to generate budget plan.');
        }
        
        const result: GenerateBudgetPlanOutput = await response.json();
        setState({ message: result.budgetPlan, error: null });
    } catch (e: any) {
        setState({ message: null, error: e.message || "An unexpected error occurred." });
    } finally {
        setIsPending(false);
    }
  };

  if (!user) return null;

  return (
    <AssistantCard
      title="Personalized Budget Plan"
      description="Get a budget plan tailored to your finances and goals."
      icon={<FileText className="h-6 w-6 text-muted-foreground" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className='space-y-2'>
                <Label htmlFor="income">Monthly Income ({user.currency})</Label>
                <Input name="income" id="income" type="number" defaultValue={user.monthlySalary} required />
            </div>
            <div className='space-y-2'>
                <Label htmlFor="expenses">Monthly Expenses ({user.currency})</Label>
                <Input name="expenses" id="expenses" type="number" step=".01" defaultValue={f.stats.expenses} required />
            </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="savingsGoals">Savings Goals</Label>
          <Textarea name="savingsGoals" id="savingsGoals" defaultValue={f.goals.map(i=>`${i.name}: ${i.amount-i.progress} remaining by ${i.date}`).join('\n')} placeholder="e.g. Save for a down payment, build an emergency fund." required />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Input name="currency" id="currency" defaultValue={user.currency} required readOnly />
            </div>
        </div>
        
        <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Generate Plan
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

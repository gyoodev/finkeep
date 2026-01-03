'use client';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { handleGenerateBudgetPlan } from '../actions';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AssistantCard } from './assistant-card';
import { FileText, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/data-context';

const initialState = {
  message: null,
  error: null,
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      Generate Plan
    </Button>
  );
}

export function BudgetPlanner() {
  const [state, formAction] = useActionState(handleGenerateBudgetPlan, initialState);
  const { userData } = useData();
  const user = userData.userProfile;

  if (!user) return null;

  return (
    <AssistantCard
      title="Personalized Budget Plan"
      description="Get a budget plan tailored to your finances and goals."
      icon={<FileText className="h-6 w-6 text-muted-foreground" />}
    >
      <form action={formAction} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className='space-y-2'>
                <Label htmlFor="income">Monthly Income ({user.currency})</Label>
                <Input name="income" id="income" type="number" defaultValue={user.monthlySalary} required />
            </div>
            <div className='space-y-2'>
                <Label htmlFor="expenses">Monthly Expenses ({user.currency})</Label>
                <Input name="expenses" id="expenses" type="number" placeholder='1500' required />
            </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="savingsGoals">Savings Goals</Label>
          <Textarea name="savingsGoals" id="savingsGoals" placeholder="e.g. Save for a down payment, build an emergency fund." required />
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

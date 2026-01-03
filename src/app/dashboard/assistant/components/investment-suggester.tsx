'use client';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { handleGetInvestmentSuggestions } from '../actions';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AssistantCard } from './assistant-card';
import { Lightbulb, Loader2 } from 'lucide-react';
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
      Get Suggestions
    </Button>
  );
}

export function InvestmentSuggester() {
  const [state, formAction] = useActionState(handleGetInvestmentSuggestions, initialState);
  const { userData } = useData();
  const user = userData.userProfile;

  if (!user) return null;

  return (
    <AssistantCard
      title="Investment Suggestions"
      description="Discover investment opportunities based on your profile."
      icon={<Lightbulb className="h-6 w-6 text-muted-foreground" />}
    >
      <form action={formAction} className="space-y-4">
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

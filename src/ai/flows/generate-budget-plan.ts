'use server';

/**
 * @fileOverview A flow for generating a personalized budget plan based on user data.
 *
 * - generateBudgetPlan - A function that generates a budget plan.
 * - GenerateBudgetPlanInput - The input type for the generateBudgetPlan function.
 * - GenerateBudgetPlanOutput - The return type for the generateBudgetPlan function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateBudgetPlanInputSchema = z.object({
  income: z.number().describe('The user monthly income.'),
  expenses: z.number().describe('The user total monthly expenses.'),
  savingsGoals: z.string().describe('The user savings goals.'),
  riskTolerance: z.string().describe('The user risk tolerance level.'),
  currency: z.string().describe('The user preferred currency.'),
});

export type GenerateBudgetPlanInput = z.infer<typeof GenerateBudgetPlanInputSchema>;

const GenerateBudgetPlanOutputSchema = z.object({
  budgetPlan: z.string().describe('The generated personalized budget plan.'),
});

export type GenerateBudgetPlanOutput = z.infer<typeof GenerateBudgetPlanOutputSchema>;

export async function generateBudgetPlan(input: GenerateBudgetPlanInput): Promise<GenerateBudgetPlanOutput> {
  return generateBudgetPlanFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateBudgetPlanPrompt',
  input: {schema: GenerateBudgetPlanInputSchema},
  output: {schema: GenerateBudgetPlanOutputSchema},
  prompt: `You are a personal finance advisor. Generate a personalized budget plan for the user based on the following information:

Income: {{income}} {{currency}}
Expenses: {{expenses}} {{currency}}
Savings Goals: {{savingsGoals}}
Risk Tolerance: {{riskTolerance}}

Consider the user's income, expenses, savings goals, and risk tolerance to create a comprehensive budget plan. The budget plan should include specific recommendations for managing income, reducing expenses, and achieving savings goals. Provide actionable steps and strategies that the user can implement to improve their financial situation.
`,
});

const generateBudgetPlanFlow = ai.defineFlow(
  {
    name: 'generateBudgetPlanFlow',
    inputSchema: GenerateBudgetPlanInputSchema,
    outputSchema: GenerateBudgetPlanOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

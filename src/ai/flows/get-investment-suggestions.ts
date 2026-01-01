'use server';

/**
 * @fileOverview Provides investment suggestions based on user's financial goals, risk tolerance, and budget.
 *
 * - getInvestmentSuggestions - A function that returns investment suggestions.
 * - GetInvestmentSuggestionsInput - The input type for the getInvestmentSuggestions function.
 * - GetInvestmentSuggestionsOutput - The return type for the getInvestmentSuggestions function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GetInvestmentSuggestionsInputSchema = z.object({
  financialGoals: z
    .string()
    .describe('The user financial goals, e.g., retirement, buying a house.'),
  riskTolerance: z
    .string()
    .describe(
      'The user risk tolerance, e.g., low, medium, or high. This represents how comfortable the user is with potentially losing money in exchange for higher returns.'
    ),
  monthlyBudget: z
    .number()
    .describe(
      'The user monthly budget for investments. This is the amount of money the user can afford to invest each month.'
    ),
  currentSavings: z
    .number()
    .describe(
      'The user current total savings. This is the total amount of money the user has saved up.'
    ),
});
export type GetInvestmentSuggestionsInput = z.infer<
  typeof GetInvestmentSuggestionsInputSchema
>;

const GetInvestmentSuggestionsOutputSchema = z.object({
  investmentSuggestions: z
    .string()
    .describe(
      'A list of investment suggestions tailored to the user financial goals, risk tolerance and current budget.'
    ),
});
export type GetInvestmentSuggestionsOutput = z.infer<
  typeof GetInvestmentSuggestionsOutputSchema
>;

export async function getInvestmentSuggestions(
  input: GetInvestmentSuggestionsInput
): Promise<GetInvestmentSuggestionsOutput> {
  return getInvestmentSuggestionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'getInvestmentSuggestionsPrompt',
  input: {schema: GetInvestmentSuggestionsInputSchema},
  output: {schema: GetInvestmentSuggestionsOutputSchema},
  prompt: `You are a financial advisor. Provide investment opportunities based on the user's financial goals, risk tolerance, and current budget.

Financial Goals: {{{financialGoals}}}
Risk Tolerance: {{{riskTolerance}}}
Monthly Budget: {{{monthlyBudget}}}
Current Savings: {{{currentSavings}}}

Investment Suggestions:`,
});

const getInvestmentSuggestionsFlow = ai.defineFlow(
  {
    name: 'getInvestmentSuggestionsFlow',
    inputSchema: GetInvestmentSuggestionsInputSchema,
    outputSchema: GetInvestmentSuggestionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

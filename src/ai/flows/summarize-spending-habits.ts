// SummarizeSpendingHabits.ts
'use server';
/**
 * @fileOverview Provides a summary of the user's spending habits for the current month.
 *
 * - summarizeSpendingHabits - A function that generates a summary of spending habits.
 * - SummarizeSpendingHabitsInput - The input type for the summarizeSpendingHabits function.
 * - SummarizeSpendingHabitsOutput - The return type for the summarizeSpendingHabits function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeSpendingHabitsInputSchema = z.object({
  monthlyIncome: z.number().describe('The user\'s total monthly income.'),
  totalExpenses: z.number().describe('The user\'s total expenses for the month.'),
  categoryExpenses: z.record(z.string(), z.number()).describe('A record of expenses by category (e.g., {\
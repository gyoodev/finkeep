
'use server';
/**
 * @fileOverview A conversational AI agent for financial advice.
 *
 * - finkeepBot - A function that handles the conversational interaction with the bot.
 * - FinkeepBotInput - The input type for the finkeepBot function.
 * - FinkeepBotOutput - The return type for the finkeepBot function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { generateBudgetPlan } from './generate-budget-plan';
import { getInvestmentSuggestions } from './get-investment-suggestions';
import { summarizeSpendingHabits } from './summarize-spending-habits';
import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();


const FinkeepBotInputSchema = z.object({
  message: z.string().describe('The user message to the bot.'),
  userId: z.string().describe('The user ID.'),
});
export type FinkeepBotInput = z.infer<typeof FinkeepBotInputSchema>;

const FinkeepBotOutputSchema = z.object({
  response: z.string().describe('The bot\'s response to the user.'),
});
export type FinkeepBotOutput = z.infer<typeof FinkeepBotOutputSchema>;

// Define tools for the bot
const generateBudgetPlanTool = ai.defineTool(
  {
    name: 'generateBudgetPlan',
    description: 'Generates a personalized budget plan for the user.',
    inputSchema: z.object({
        income: z.number().describe('The user monthly income.'),
        expenses: z.number().describe('The user total monthly expenses.'),
        savingsGoals: z.string().describe('The user savings goals.'),
        riskTolerance: z.string().describe('The user risk tolerance level.'),
        currency: z.string().describe('The user preferred currency.'),
      }),
    outputSchema: z.object({
      budgetPlan: z.string().describe('The generated personalized budget plan.'),
    }),
  },
  async (input) => {
    return await generateBudgetPlan(input);
  }
);

const getInvestmentSuggestionsTool = ai.defineTool(
    {
        name: 'getInvestmentSuggestions',
        description: 'Provides investment suggestions based on user\'s financial goals, risk tolerance, and budget.',
        inputSchema: z.object({
            financialGoals: z.string().describe('The user financial goals, e.g., retirement, buying a house.'),
            riskTolerance: z.string().describe('The user risk tolerance, e.g., low, medium, or high.'),
            monthlyBudget: z.number().describe('The user monthly budget for investments.'),
            currentSavings: z.number().describe('The user current total savings.'),
        }),
        outputSchema: z.object({
            investmentSuggestions: z.string().describe('A list of investment suggestions tailored to the user financial goals, risk tolerance and current budget.'),
        }),
    },
    async (input) => {
        return await getInvestmentSuggestions(input);
    }
);

const summarizeSpendingHabitsTool = ai.defineTool(
    {
        name: 'summarizeSpendingHabits',
        description: 'Provides a summary of the user\'s spending habits for the current month.',
        inputSchema: z.object({
            monthlyIncome: z.number().describe("The user's total monthly income."),
            userId: z.string().describe("The user's ID to fetch transactions."),
        }),
        outputSchema: z.object({
            spendingSummary: z.string().describe('A concise summary of the user\'s spending habits.'),
        }),
    },
    async (input) => {
        const transactionsRef = db.collection(`users/${input.userId}/transactions`);
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        
        const snapshot = await transactionsRef.where('date', '>=', startOfMonth).get();
        
        const categoryExpenses: Record<string, number> = {};
        let totalExpenses = 0;

        snapshot.forEach(doc => {
            const transaction = doc.data();
            if (transaction.type === 'Expense') {
                totalExpenses += transaction.amount;
                if (categoryExpenses[transaction.category]) {
                    categoryExpenses[transaction.category] += transaction.amount;
                } else {
                    categoryExpenses[transaction.category] = transaction.amount;
                }
            }
        });

        return await summarizeSpendingHabits({
            monthlyIncome: input.monthlyIncome,
            totalExpenses,
            categoryExpenses,
        });
    }
);

const getUserProfileTool = ai.defineTool(
    {
        name: 'getUserProfile',
        description: 'Retrieves the user\'s profile information from Firestore.',
        inputSchema: z.object({
            userId: z.string().describe('The user ID.'),
        }),
        outputSchema: z.any(),
    },
    async (input) => {
        const userProfileRef = db.collection('users').doc(input.userId);
        const userProfileSnap = await userProfileRef.get();
        if (userProfileSnap.exists) {
            return userProfileSnap.data();
        } else {
            return { error: 'User profile not found.' };
        }
    }
);


const prompt = ai.definePrompt({
    name: 'finkeepBotPrompt',
    input: {schema: FinkeepBotInputSchema},
    output: {schema: FinkeepBotOutputSchema},
    tools: [generateBudgetPlanTool, getInvestmentSuggestionsTool, summarizeSpendingHabitsTool, getUserProfileTool],
    prompt: `You are FinKeep Assistant, an AI financial assistant. Your goal is to provide smart financial advice and help users manage their finances.

    Use the available tools to answer user questions about their finances, generate budget plans, suggest investments, and summarize spending habits.
    
    If the user asks a question that requires their profile information, use the getUserProfile tool to retrieve it. When using summarizeSpendingHabits, you must provide the 'userId' and 'monthlyIncome' from the user's profile.
    
    User message: {{message}}`,
});


const finkeepBotFlow = ai.defineFlow(
    {
        name: 'finkeepBotFlow',
        inputSchema: FinkeepBotInputSchema,
        outputSchema: FinkeepBotOutputSchema,
    },
    async (input) => {
        const {output} = await prompt(input);
        return output!;
    }
);


export async function finkeepBot(input: FinkeepBotInput): Promise<FinkeepBotOutput> {
  return finkeepBotFlow(input);
}

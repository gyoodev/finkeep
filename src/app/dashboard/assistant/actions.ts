
'use server';

import { generateBudgetPlan } from "@/ai/flows/generate-budget-plan";
import { getInvestmentSuggestions } from "@/ai/flows/get-investment-suggestions";
import { summarizeSpendingHabits } from "@/ai/flows/summarize-spending-habits";
import type { Transaction } from "@/lib/types";

export async function handleGenerateBudgetPlan(prevState: any, formData: FormData) {
    try {
        const input = {
            income: Number(formData.get('income')),
            expenses: Number(formData.get('expenses')),
            savingsGoals: formData.get('savingsGoals') as string,
            riskTolerance: formData.get('riskTolerance') as string,
            currency: formData.get('currency') as string,
        };
        const result = await generateBudgetPlan(input);
        return { message: result.budgetPlan, error: null };
    } catch (e: any) {
        return { message: null, error: e.message };
    }
}


export async function handleGetInvestmentSuggestions(prevState: any, formData: FormData) {
    try {
        const input = {
            savingsGoals: formData.get('savingsGoals') as string,
            riskTolerance: formData.get('riskTolerance') as string,
            monthlyBudget: Number(formData.get('monthlyBudget')),
            currentSavings: Number(formData.get('currentSavings')),
        };
        const result = await getInvestmentSuggestions(input);
        return { message: result.investmentSuggestions, error: null };
    } catch (e: any) {
        return { message: null, error: e.message };
    }
}


export async function getSpendingSummary(monthlyIncome: number, transactions: Transaction[]): Promise<{ message: string | null, error: string | null }> {
    try {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        
        const monthlyTransactions = transactions.filter(t => t.date >= startOfMonth);

        const categoryExpenses: Record<string, number> = {};
        let totalExpenses = 0;

        monthlyTransactions.forEach(transaction => {
            if (transaction.type === 'Expense') {
                totalExpenses += transaction.amount;
                if (categoryExpenses[transaction.category]) {
                    categoryExpenses[transaction.category] += transaction.amount;
                } else {
                    categoryExpenses[transaction.category] = transaction.amount;
                }
            }
        });

        const result = await summarizeSpendingHabits({
            monthlyIncome,
            totalExpenses,
            categoryExpenses,
        });

        return { message: result.spendingSummary, error: null };
    } catch (e: any) {
        console.error("Error summarizing spending:", e);
        return { message: null, error: e.message || "Failed to get spending summary." };
    }
}

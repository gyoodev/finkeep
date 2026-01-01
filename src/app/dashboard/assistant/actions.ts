'use server';

import { generateBudgetPlan } from "@/ai/flows/generate-budget-plan";
import { getInvestmentSuggestions } from "@/ai/flows/get-investment-suggestions";
import { summarizeSpendingHabits } from "@/ai/flows/summarize-spending-habits";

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
            financialGoals: formData.get('financialGoals') as string,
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


export async function handleSummarizeSpending(prevState: any, formData: FormData) {
    try {
        // This is a simplified version. A real app would fetch transaction data.
        const input = {
            monthlyIncome: 5750,
            totalExpenses: 1546.24,
            categoryExpenses: {
                "Food": 230.75,
                "Transport": 45.50,
                "Housing": 1200,
                "Entertainment": 45.99,
                "Shopping": 25.00
            }
        };
        const result = await summarizeSpendingHabits(input);
        return { message: result.spendingSummary, error: null };
    } catch (e: any) {
        return { message: null, error: e.message };
    }
}

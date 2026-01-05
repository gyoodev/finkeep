
import { NextRequest, NextResponse } from 'next/server';
import { finkeepBot } from '@/ai/flows/finkeep-bot-flow';
import { generateBudgetPlan } from '@/ai/flows/generate-budget-plan';
import { getInvestmentSuggestions } from '@/ai/flows/get-investment-suggestions';
import { summarizeSpendingHabits } from '@/ai/flows/summarize-spending-habits';

const callableFlows = {
    finkeepBot,
    generateBudgetPlan,
    getInvestmentSuggestions,
    summarizeSpendingHabits,
};

export async function POST(req: NextRequest) {
  try {
    const { flow, input } = await req.json();

    if (!flow || typeof flow !== 'string' || !(flow in callableFlows)) {
      return NextResponse.json({ error: 'Invalid flow specified.' }, { status: 400 });
    }

    const flowToCall = callableFlows[flow as keyof typeof callableFlows];
    
    // We are trusting that the client sends the correct input shape.
    // For a production app, you would add robust validation here (e.g., with Zod).
    const result = await flowToCall(input);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error(`Error executing flow:`, error);
    return NextResponse.json({ 
        error: 'An error occurred while processing your request.',
        details: error.message || 'Unknown error'
    }, { status: 500 });
  }
}

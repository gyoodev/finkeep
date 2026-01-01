import { config } from 'dotenv';
config();

import '@/ai/flows/generate-budget-plan.ts';
import '@/ai/flows/get-investment-suggestions.ts';
import '@/ai/flows/summarize-spending-habits.ts';
import '@/ai/flows/finkeep-bot-flow.ts';

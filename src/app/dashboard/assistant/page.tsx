
import { BudgetPlanner } from "./components/budget-planner";
import {Capture} from '../plan/capture'
import { InvestmentSuggester } from "./components/investment-suggester";
import { SpendingSummarizer } from "./components/spending-summarizer";

export default function AssistantPage() {
  return (
    <div className="space-y-6">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">FinKeep Assistant</h1>
            <p className="text-muted-foreground">
                Your AI-powered financial assistant for smart advice.
            </p>
        </div>

        <Capture/>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <BudgetPlanner />
            <InvestmentSuggester />
        </div>
        <div>
            <SpendingSummarizer />
        </div>
    </div>
  );
}

export const ultraCatalog = {
  coach: ['AI Financial Coach', 'AI insights', 'aiAssistant'],
  predictor: ['Spending predictor', 'AI insights', 'aiAssistant'],
  anomalies: ['Anomaly detection', 'AI insights', 'aiAssistant'],
  audit: ['Subscription auditor', 'AI insights', 'aiAssistant'],
  health: ['Financial health report', 'AI insights', 'aiAssistant'],
  rebalance: ['Portfolio rebalancer', 'Investing', 'investments'],
  fire: ['FIRE calculator', 'Investing', 'calculators'],
  dividends: ['Dividend tracker', 'Investing', 'investments'],
  risk: ['Investment risk', 'Investing', 'investments'],
  millionaire: ['Millionaire roadmap', 'Investing', 'calculators'],
  inflation: ['Inflation simulator', 'Investing', 'calculators'],
  housing: ['Rent vs buy', 'Planning', 'calculators'],
  mortgage: ['Mortgage optimizer', 'Planning', 'calculators'],
  purchase: ['Purchase simulator', 'Planning', 'calculators'],
  retirement: ['Retirement planner', 'Planning', 'calculators'],
  events: ['Life event planner', 'Planning', 'calculators'],
  challenge: ['Savings challenges', 'Planning', 'calculators'],
  household: ['Household dashboard', 'Family & business', 'reports'],
  business: ['Business expenses', 'Family & business', 'reports'],
  invoice: ['Invoice generator', 'Family & business', 'reports'],
  fx: ['Multi-currency portfolio', 'Family & business', 'investments'],
  vault: ['Document vault', 'Family & business', 'reports'],
} as const;

export type UltraView = keyof typeof ultraCatalog;
export const ultraViews = Object.keys(ultraCatalog) as UltraView[];
export function isUltraView(view: string): view is UltraView {
  return Object.hasOwn(ultraCatalog, view);
}

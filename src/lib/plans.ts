export type PlanTier = 'free' | 'plus' | 'pro';

export const PLAN_ORDER: PlanTier[] = ['free', 'plus', 'pro'];

export type PlanFeature =
  | 'unlimitedTracking'
  | 'forecasts'
  | 'customDashboard'
  | 'goalRoadmap'
  | 'deepDive'
  | 'portfolioXray'
  | 'debtOptimizer'
  | 'advisorReport'
  | 'printReports';

export const PLAN_FEATURES: Record<PlanTier, PlanFeature[]> = {
  free: [],
  plus: ['unlimitedTracking', 'forecasts', 'customDashboard', 'goalRoadmap', 'deepDive'],
  pro: [
    'unlimitedTracking',
    'forecasts',
    'customDashboard',
    'goalRoadmap',
    'deepDive',
    'portfolioXray',
    'debtOptimizer',
    'advisorReport',
    'printReports',
  ],
};

export const PLAN_LIMITS: Record<PlanTier, { ai: number; scans: number; accounts: number; budgets: number; goals: number }> = {
  free: { ai: 15, scans: 3, accounts: 3, budgets: 5, goals: 2 },
  plus: { ai: 250, scans: 30, accounts: Infinity, budgets: Infinity, goals: Infinity },
  pro: { ai: 1000, scans: 100, accounts: Infinity, budgets: Infinity, goals: Infinity },
};

export type PlanDefinition = {
  tier: PlanTier;
  name: string;
  price: number;
  tagline: string;
  description: string;
  features: string[];
  isPopular: boolean;
  minPlan?: PlanTier;
};

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: 'free',
    name: 'Free',
    price: 0,
    tagline: 'Start tracking',
    description: 'For building a clear picture of your everyday spending and first savings goals.',
    features: [
      '3 accounts, 5 monthly budgets and 2 savings goals',
      '15 AI assistant messages per month',
      '3 receipt scans per month',
      'Transaction tracking, bills and calendar',
      'CSV and Excel exports',
    ],
    isPopular: false,
  },
  plus: {
    tier: 'plus',
    name: 'Plus',
    price: 6.99,
    tagline: 'Plan ahead',
    description: 'For people who want forecasts, a savings roadmap and deeper spending insights.',
    features: [
      'Everything in Free, with unlimited accounts, budgets and goals',
      '250 AI assistant messages and 30 receipt scans per month',
      'Cash-flow forecasts and Scenario Lab purchase testing',
      'Goal Roadmap with required monthly savings per goal',
      'Spending Deep Dive with month-over-month category trends',
      'Custom dashboard layout',
    ],
    isPopular: true,
    minPlan: 'plus',
  },
  pro: {
    tier: 'pro',
    name: 'Pro',
    price: 14.99,
    tagline: 'Complete wealth toolkit',
    description: 'For active investors and households that want advanced analysis and AI reporting.',
    features: [
      'Everything in Plus',
      '1,000 AI assistant messages and 100 receipt scans per month',
      'Portfolio X-ray with allocation, concentration and quote coverage',
      'Debt Payoff Optimizer with avalanche vs snowball timelines',
      'Monthly AI Advisor Report with wins, risks and next actions',
      'Printable PDF reports',
    ],
    isPopular: false,
    minPlan: 'pro',
  },
};

export const PLAN_COMPARISON: { feature: string; free: string; plus: string; pro: string }[] = [
  { feature: 'Accounts', free: '3', plus: 'Unlimited', pro: 'Unlimited' },
  { feature: 'Monthly budgets', free: '5', plus: 'Unlimited', pro: 'Unlimited' },
  { feature: 'Savings goals', free: '2', plus: 'Unlimited', pro: 'Unlimited' },
  { feature: 'AI assistant messages / month', free: '15', plus: '250', pro: '1,000' },
  { feature: 'Receipt scans / month', free: '3', plus: '30', pro: '100' },
  { feature: 'CSV and Excel exports', free: 'Included', plus: 'Included', pro: 'Included' },
  { feature: 'Cash-flow forecasts & Scenario Lab', free: '—', plus: 'Included', pro: 'Included' },
  { feature: 'Goal Roadmap', free: '—', plus: 'Included', pro: 'Included' },
  { feature: 'Spending Deep Dive', free: '—', plus: 'Included', pro: 'Included' },
  { feature: 'Custom dashboard layout', free: '—', plus: 'Included', pro: 'Included' },
  { feature: 'Portfolio X-ray', free: '—', plus: '—', pro: 'Included' },
  { feature: 'Debt Payoff Optimizer', free: '—', plus: '—', pro: 'Included' },
  { feature: 'Monthly AI Advisor Report', free: '—', plus: '—', pro: 'Included' },
  { feature: 'Printable PDF reports', free: '—', plus: '—', pro: 'Included' },
];

export const REQUIRED_PLAN_FOR_FLOW: Record<string, PlanTier> = {
  advisorReport: 'pro',
};

export const FEATURE_MIN_PLAN: Record<PlanFeature, PlanTier> = {
  unlimitedTracking: 'plus',
  forecasts: 'plus',
  customDashboard: 'plus',
  goalRoadmap: 'plus',
  deepDive: 'plus',
  portfolioXray: 'pro',
  debtOptimizer: 'pro',
  advisorReport: 'pro',
  printReports: 'pro',
};

export const PLAN_RANK: Record<PlanTier, number> = { free: 0, plus: 1, pro: 2 };

export const planName = (plan: PlanTier) => PLAN_CATALOG[plan].name;

export function normalizePlan(value: unknown): PlanTier {
  const name = String(value ?? '')
    .trim()
    .toLowerCase();
  if (name === 'plus' || name === 'pro' || name === 'free') return name;
  return 'free';
}

export function planAtLeast(plan: PlanTier, required: PlanTier): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[required];
}

export function planHas(plan: PlanTier, feature: PlanFeature): boolean {
  return PLAN_FEATURES[plan].includes(feature);
}

export const ACTIVE_SUBSCRIPTION_STATUSES = ['active', 'trialing'];

/**
 * Resolve the effective tier from a `subscriptions/{uid}` document.
 * Supports the current `plan` field as well as legacy `pro: true` records.
 */
export function resolveSubscriptionPlan(data: unknown): PlanTier {
  if (!data || typeof data !== 'object') return 'free';
  const record = data as { plan?: unknown; tier?: unknown; pro?: unknown; status?: unknown };
  if (
    typeof record.status === 'string' &&
    !ACTIVE_SUBSCRIPTION_STATUSES.includes(record.status)
  ) {
    return 'free';
  }
  const explicit = normalizePlan(record.plan ?? record.tier);
  if (explicit !== 'free') return explicit;
  if (record.pro === true) return 'pro';
  return 'free';
}

export const planPriceLabel = (plan: PlanTier) => {
  const price = PLAN_CATALOG[plan].price;
  return price === 0 ? '$0' : `$${price.toFixed(2)}`;
};

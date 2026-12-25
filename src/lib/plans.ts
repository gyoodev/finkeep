export type PlanTier = 'free' | 'pro' | 'ultra';

export const PLAN_ORDER: PlanTier[] = ['free', 'pro', 'ultra'];

export type PlanFeature =
  | 'unlimitedTracking'
  | 'forecasts'
  | 'customDashboard'
  | 'goalRoadmap'
  | 'deepDive'
  | 'portfolioXray'
  | 'debtOptimizer'
  | 'advisorReport'
  | 'printReports'
  | 'advancedAI'
  | 'prioritySupport'
  | 'customReporting'
  | 'teamCollaboration';

export const PLAN_FEATURES: Record<PlanTier, PlanFeature[]> = {
  free: [],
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
  ultra: [
    'unlimitedTracking',
    'forecasts',
    'customDashboard',
    'goalRoadmap',
    'deepDive',
    'portfolioXray',
    'debtOptimizer',
    'advisorReport',
    'printReports',
    'advancedAI',
    'prioritySupport',
    'customReporting',
    'teamCollaboration',
  ],
};

export const PLAN_LIMITS: Record<PlanTier, { ai: number; scans: number; accounts: number; budgets: number; goals: number }> = {
  free: { ai: 15, scans: 3, accounts: 3, budgets: 5, goals: 2 },
  pro: { ai: 1000, scans: 100, accounts: Infinity, budgets: Infinity, goals: Infinity },
  ultra: { ai: 5000, scans: 500, accounts: Infinity, budgets: Infinity, goals: Infinity },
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
  billingModel?: 'recurring' | 'one-time';
  interval?: 'month' | 'year';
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
  pro: {
    tier: 'pro',
    name: 'Pro',
    price: 14.99,
    tagline: 'Complete wealth toolkit',
    description: 'For active investors and households that want advanced analysis and AI reporting.',
    features: [
      'Everything in Free',
      'Unlimited accounts, budgets and savings goals',
      '1,000 AI assistant messages and 100 receipt scans per month',
      'Cash-flow forecasts, Scenario Lab and Goal Roadmap',
      'Spending Deep Dive and custom dashboard layout',
      'Portfolio X-ray and Debt Payoff Optimizer',
      'Monthly AI Advisor Report and printable PDF reports',
    ],
    isPopular: false,
    minPlan: 'pro',
    billingModel: 'one-time',
    interval: 'month',
  },
  ultra: {
    tier: 'ultra',
    name: 'Ultra',
    price: 24.99,
    tagline: 'Maximum power',
    description: 'For power users and enterprises that want everything advanced.',
    features: [
      'Everything in Pro',
      '5,000 AI assistant messages and 500 receipt scans per month',
      'Advanced AI predictive insights',
      'Priority email support',
      'Custom financial reporting',
      'Team collaboration and shared dashboards',
    ],
    isPopular: true,
    minPlan: 'pro',
    billingModel: 'one-time',
    interval: 'year',
  },
};

export const PLAN_COMPARISON: { feature: string; free: string; pro: string; ultra: string }[] = [
  { feature: 'Accounts', free: '3', pro: 'Unlimited', ultra: 'Unlimited' },
  { feature: 'Monthly budgets', free: '5', pro: 'Unlimited', ultra: 'Unlimited' },
  { feature: 'Savings goals', free: '2', pro: 'Unlimited', ultra: 'Unlimited' },
  { feature: 'AI assistant messages / month', free: '15', pro: '1,000', ultra: '5,000' },
  { feature: 'Receipt scans / month', free: '3', pro: '100', ultra: '500' },
  { feature: 'CSV and Excel exports', free: 'Included', pro: 'Included', ultra: 'Included' },
  { feature: 'Cash-flow forecasts & Scenario Lab', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Goal Roadmap', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Spending Deep Dive', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Custom dashboard layout', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Portfolio X-ray', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Debt Payoff Optimizer', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Monthly AI Advisor Report', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Printable PDF reports', free: '—', pro: 'Included', ultra: 'Included' },
  { feature: 'Advanced AI predictive insights', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'Priority email support', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'Custom financial reporting', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'Team collaboration and shared dashboards', free: '—', pro: '—', ultra: 'Included' },
];

export const REQUIRED_PLAN_FOR_FLOW: Record<string, PlanTier> = {
  advisorReport: 'pro',
  advancedAI: 'ultra',
  prioritySupport: 'ultra',
  customReporting: 'ultra',
  teamCollaboration: 'ultra',
};

export const FEATURE_MIN_PLAN: Record<PlanFeature, PlanTier> = {
  unlimitedTracking: 'pro',
  forecasts: 'pro',
  customDashboard: 'pro',
  goalRoadmap: 'pro',
  deepDive: 'pro',
  portfolioXray: 'pro',
  debtOptimizer: 'pro',
  advisorReport: 'pro',
  printReports: 'pro',
  advancedAI: 'ultra',
  prioritySupport: 'ultra',
  customReporting: 'ultra',
  teamCollaboration: 'ultra',
};

export const PLAN_RANK: Record<PlanTier, number> = { free: 0, pro: 1, ultra: 2 };

export const planName = (plan: PlanTier) => PLAN_CATALOG[plan].name;

export function normalizePlan(value: unknown): PlanTier {
  const name = String(value ?? '')
    .trim()
    .toLowerCase();
  if (name === 'ultra') return 'ultra';
  if (name === 'pro' || name === 'plus') return 'pro';
  return 'free';
}

export function planAtLeast(plan: PlanTier, required: PlanTier): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[required];
}

export function planHas(plan: PlanTier, feature: PlanFeature): boolean {
  return PLAN_FEATURES[plan].includes(feature);
}

export const ACTIVE_SUBSCRIPTION_STATUSES = ['active', 'trialing'];

/** Number of months a one-time plan grants access for (Pro = 1, Ultra = 12). */
export function planTermMonths(plan: PlanTier): number | null {
  if (plan === 'free') return null;
  const definition = PLAN_CATALOG[plan];
  if (definition.billingModel !== 'one-time') return null;
  return definition.interval === 'year' ? 12 : 1;
}

/** End of the active period for a one-time plan, preserving the day of month. */
export function planPeriodEnd(plan: PlanTier, from = new Date()): Date | null {
  const months = planTermMonths(plan);
  if (!months) return null;
  const end = new Date(from.getTime());
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

/** True when a subscription document has an active status and is not past its expiry. */
export function isSubscriptionActive(data: unknown, now = Date.now()): boolean {
  if (!data || typeof data !== 'object') return false;
  const record = data as { status?: unknown; expiresAt?: unknown };
  if (typeof record.status === 'string' && !ACTIVE_SUBSCRIPTION_STATUSES.includes(record.status))
    return false;
  if (record.expiresAt) {
    const expiry = Date.parse(String(record.expiresAt));
    if (Number.isFinite(expiry) && expiry <= now) return false;
  }
  return true;
}

/**
 * Resolve the effective tier from a `subscriptions/{uid}` document.
 * Supports the current `plan` field as well as legacy `pro: true` records.
 */
export function resolveSubscriptionPlan(data: unknown): PlanTier {
  if (!data || typeof data !== 'object') return 'free';
  const record = data as {
    plan?: unknown;
    tier?: unknown;
    pro?: unknown;
    ultra?: unknown;
    status?: unknown;
    expiresAt?: unknown;
  };
  if (
    typeof record.status === 'string' &&
    !ACTIVE_SUBSCRIPTION_STATUSES.includes(record.status)
  ) {
    return 'free';
  }
  if (record.expiresAt) {
    const expiry = Date.parse(String(record.expiresAt));
    if (Number.isFinite(expiry) && expiry <= Date.now()) return 'free';
  }
  const explicit = normalizePlan(record.plan ?? record.tier);
  if (explicit !== 'free') return explicit;
  if (record.pro === true) return 'pro';
  if (record.ultra === true) return 'ultra';
  return 'free';
}

export const planPriceLabel = (plan: PlanTier) => {
  const price = PLAN_CATALOG[plan].price;
  return price === 0 ? '$0' : `$${price.toFixed(2)}`;
};

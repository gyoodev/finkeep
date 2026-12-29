export type PlanTier = 'free' | 'pro' | 'ultra';

export type BillingInterval = 'month' | 'year';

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
  | 'runway'
  | 'growth'
  | 'ultraToolkit'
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
    'runway',
    'growth',
    'ultraToolkit',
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
  priceMonthly?: number;
  priceYearly?: number;
  tagline: string;
  description: string;
  features: string[];
  isPopular: boolean;
  minPlan?: PlanTier;
  billingModel?: 'recurring' | 'one-time';
  interval?: BillingInterval;
  promoEnabled?: boolean;
  promoPercent?: number;
};

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: 'free',
    name: 'Free',
    price: 0,
    priceMonthly: 0,
    priceYearly: 0,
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
    billingModel: 'one-time',
    interval: 'month',
    promoEnabled: false,
    promoPercent: 0,
  },
  pro: {
    tier: 'pro',
    name: 'Pro',
    price: 14.99,
    priceMonthly: 14.99,
    priceYearly: 149.9,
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
    promoEnabled: false,
    promoPercent: 0,
  },
  ultra: {
    tier: 'ultra',
    name: 'Ultra',
    price: 24.99,
    priceMonthly: 2.49,
    priceYearly: 24.99,
    tagline: 'Maximum power',
    description: 'For power users and enterprises that want everything advanced.',
    features: [
      'Everything in Pro',
      '5,000 AI assistant messages and 500 receipt scans per month',
      'Advanced AI predictive insights',
      'Priority email support',
      'Custom financial reporting',
      'Cash runway and investment growth planners',
      'AI coaching, portfolio analysis and retirement tools',
      'Household sharing, invoices and private document storage',
      'Team collaboration and shared dashboards',
    ],
    isPopular: true,
    minPlan: 'pro',
    billingModel: 'one-time',
    interval: 'year',
    promoEnabled: false,
    promoPercent: 0,
  },
};

export type EffectivePlanPricing = {
  interval: BillingInterval;
  priceMonthly: number;
  priceYearly: number;
  listPrice: number;
  promoEnabled: boolean;
  promoPercent: number;
  finalPrice: number;
  discountPercent: number;
  discountAmount: number;
};

function finiteNumber(value: unknown): number | null {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeBillingInterval(
  value: unknown,
  fallback: BillingInterval = 'month',
): BillingInterval {
  return value === 'month' || value === 'year' ? value : fallback;
}

export function normalizePromoPercent(value: unknown): number {
  const parsed = finiteNumber(value);
  if (parsed === null) return 0;
  return Math.min(100, Math.max(0, Math.round(parsed * 100) / 100));
}

export function normalizePlanPrice(value: unknown): number | null {
  const parsed = finiteNumber(value);
  if (parsed === null || parsed < 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function applyPlanPromotion(
  price: number,
  enabled: boolean,
  percent: number,
): number {
  const base = Number.isFinite(price) && price > 0 ? price : 0;
  const discount = normalizePromoPercent(percent);
  if (!enabled || discount <= 0 || base <= 0) return base;
  return Math.max(0, Math.round(base * (100 - discount)) / 100);
}

/**
 * Resolve a plan document (including legacy documents that only stored
 * `price`) into the monthly/yearly prices, active period, promotion and
 * discounted price shown to customers.
 */
export function resolvePlanPricing(
  source:
    | {
        price?: unknown;
        priceMonthly?: unknown;
        priceYearly?: unknown;
        interval?: unknown;
        promoEnabled?: unknown;
        promoPercent?: unknown;
      }
    | null
    | undefined,
  tier: PlanTier = 'free',
): EffectivePlanPricing {
  const fallback = PLAN_CATALOG[tier];
  const interval = normalizeBillingInterval(source?.interval, fallback.interval ?? 'month');
  const legacy = normalizePlanPrice(source?.price);
  const priceMonthly =
    tier === 'free'
      ? 0
      : (normalizePlanPrice(source?.priceMonthly) ??
        legacy ??
        fallback.priceMonthly ??
        fallback.price);
  const priceYearly =
    tier === 'free'
      ? 0
      : (normalizePlanPrice(source?.priceYearly) ??
        legacy ??
        fallback.priceYearly ??
        fallback.price);
  const promoEnabled =
    typeof source?.promoEnabled === 'boolean'
      ? source.promoEnabled
      : Boolean(fallback.promoEnabled);
  const promoPercent = normalizePromoPercent(source?.promoPercent ?? fallback.promoPercent ?? 0);
  const listPrice = interval === 'year' ? priceYearly : priceMonthly;
  const finalPrice = applyPlanPromotion(listPrice, promoEnabled, promoPercent);
  const discountAmount = Math.max(0, Math.round((listPrice - finalPrice) * 100) / 100);
  return {
    interval,
    priceMonthly,
    priceYearly,
    listPrice,
    promoEnabled,
    promoPercent,
    finalPrice,
    discountPercent: promoEnabled ? promoPercent : 0,
    discountAmount,
  };
}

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
  { feature: 'Cash runway & investment growth', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'AI coaching, spending predictions & subscription audits', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'Portfolio, FIRE, mortgage & life event planners', free: '—', pro: '—', ultra: 'Included' },
  { feature: 'Business expenses, invoices & document vault', free: '—', pro: '—', ultra: 'Included' },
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
  ultraToolkit: 'ultra',
  runway: 'ultra',
  growth: 'ultra',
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

export function normalizePlanTier(value: unknown): PlanTier | null {
  const name = String(value ?? '')
    .trim()
    .toLowerCase();
  if (name === 'ultra') return 'ultra';
  if (name === 'pro' || name === 'plus') return 'pro';
  if (name === 'free') return 'free';
  return null;
}

export function normalizePlan(value: unknown): PlanTier {
  return normalizePlanTier(value) ?? 'free';
}

export function planAtLeast(plan: PlanTier, required: PlanTier): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[required];
}

export function planHas(plan: PlanTier, feature: PlanFeature): boolean {
  return PLAN_FEATURES[plan].includes(feature);
}

export const ACTIVE_SUBSCRIPTION_STATUSES = ['active', 'trialing'];

/** Number of months a one-time plan grants access for (Pro = 1, Ultra = 12). */
export function planTermMonths(plan: PlanTier, interval?: BillingInterval): number | null {
  if (plan === 'free') return null;
  const definition = PLAN_CATALOG[plan];
  if (definition.billingModel !== 'one-time') return null;
  const active = normalizeBillingInterval(
    interval ?? definition.interval,
    definition.interval ?? 'month',
  );
  return active === 'year' ? 12 : 1;
}

/** Add calendar months to a date while preserving the day of month. */
export function addPlanMonths(from: Date, months: number): Date {
  const end = new Date(from.getTime());
  const count = Math.max(0, Math.trunc(months));
  if (!count) return end;
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + count);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

/** End of the active period for a one-time plan, preserving the day of month. */
export function planPeriodEnd(
  plan: PlanTier,
  from = new Date(),
  interval?: BillingInterval,
): Date | null {
  const months = planTermMonths(plan, interval);
  if (!months) return null;
  return addPlanMonths(from, months);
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

export const planPriceLabel = (plan: PlanTier, interval?: BillingInterval) => {
  const definition = PLAN_CATALOG[plan];
  const activeInterval = normalizeBillingInterval(
    interval ?? definition.interval,
    definition.interval ?? 'month',
  );
  const price =
    plan === 'free'
      ? 0
      : activeInterval === 'year'
        ? (definition.priceYearly ?? definition.price)
        : (definition.priceMonthly ?? definition.price);
  return price === 0 ? '$0' : `$${price.toFixed(2)}`;
};

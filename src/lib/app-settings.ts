import { isUltraView, ultraCatalog } from './ultra-catalog';

export const SETTINGS_COLLECTION = 'settings';
export const SETTINGS_DOC_ID = 'app';

export type AppToolKey =
  | 'aiAssistant'
  | 'receiptScanner'
  | 'investments'
  | 'budgets'
  | 'reports'
  | 'calculators'
  | 'publicToolkit';

export type ToolDefinition = {
  key: AppToolKey;
  label: string;
  description: string;
};

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    key: 'aiAssistant',
    label: 'FinKeep AI assistant',
    description: 'AI chat, planning tools and the floating assistant button.',
  },
  {
    key: 'receiptScanner',
    label: 'Receipt & note scanner',
    description: 'Turn a receipt image or note into a draft transaction with AI.',
  },
  {
    key: 'investments',
    label: 'Investments & watchlist',
    description: 'Portfolio tracking, investment tools and the market watchlist.',
  },
  {
    key: 'budgets',
    label: 'Budgets',
    description: 'Monthly category budgets and spending limits.',
  },
  {
    key: 'reports',
    label: 'Reports & forecasts',
    description: 'Net worth, forecasts, reports and printable exports.',
  },
  {
    key: 'calculators',
    label: 'Calculators',
    description: 'Interactive finance calculators.',
  },
  {
    key: 'publicToolkit',
    label: 'Homepage demo toolkit',
    description: 'Interactive sample tools shown to visitors on the landing page.',
  },
];

const TOOL_KEYS = TOOL_DEFINITIONS.map(({ key }) => key);

export type SeoPageKey = 'home' | 'pricing' | 'faq';

export type SeoPageSettings = {
  title: string;
  description: string;
};

export type SeoSettings = Record<SeoPageKey, SeoPageSettings> & {
  keywords: string;
};

export type AppSettings = {
  siteName: string;
  siteDescription: string;
  supportEmail: string;
  tools: Record<AppToolKey, boolean>;
  seo: SeoSettings;
};

const DEFAULT_SITE_NAME = 'FinKeep';
const DEFAULT_SITE_DESCRIPTION =
  'Track expenses, plan monthly budgets, and reach your savings goals with FinKeep.';
const DEFAULT_SUPPORT_EMAIL = 'contact@finkeep.app';

const DEFAULT_SEO: SeoSettings = {
  home: {
    title: 'FinKeep – Personal Finance Tracker & Budget Planner',
    description:
      'Track expenses, plan monthly budgets and save for your goals with FinKeep. Explore cash flow forecasts, receipt scanning and free interactive budgeting tools.',
  },
  pricing: {
    title: 'FinKeep Pricing – Budgeting Tools & Plan Features',
    description:
      'See what’s included in FinKeep, from expense tracking and savings goals to cash forecasts, AI receipt scanning and financial reports.',
  },
  faq: {
    title: 'FinKeep FAQ – Accounts, Budgets & Expense Tracking',
    description:
      'Learn how to get started with FinKeep, record expenses, plan a budget, track savings goals and export your financial records.',
  },
  keywords: '',
};

function defaultTools(): Record<AppToolKey, boolean> {
  return TOOL_KEYS.reduce(
    (tools, key) => {
      tools[key] = true;
      return tools;
    },
    {} as Record<AppToolKey, boolean>,
  );
}

export function defaultAppSettings(): AppSettings {
  return {
    siteName: DEFAULT_SITE_NAME,
    siteDescription: DEFAULT_SITE_DESCRIPTION,
    supportEmail: DEFAULT_SUPPORT_EMAIL,
    tools: defaultTools(),
    seo: {
      home: { ...DEFAULT_SEO.home },
      pricing: { ...DEFAULT_SEO.pricing },
      faq: { ...DEFAULT_SEO.faq },
      keywords: DEFAULT_SEO.keywords,
    },
  };
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function optionalText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Normalize partial or legacy Firestore settings into a complete settings object. */
export function normalizeAppSettings(value: unknown): AppSettings {
  const defaults = defaultAppSettings();
  if (!value || typeof value !== 'object') return defaults;
  const data = value as Record<string, unknown>;
  const rawTools =
    data.tools && typeof data.tools === 'object'
      ? (data.tools as Record<string, unknown>)
      : {};
  const rawSeo =
    data.seo && typeof data.seo === 'object'
      ? (data.seo as Record<string, unknown>)
      : {};
  const seoPage = (key: SeoPageKey): SeoPageSettings => {
    const rawPage =
      rawSeo[key] && typeof rawSeo[key] === 'object'
        ? (rawSeo[key] as Record<string, unknown>)
        : {};
    return {
      title: text(rawPage.title, defaults.seo[key].title),
      description: text(rawPage.description, defaults.seo[key].description),
    };
  };
  return {
    siteName: text(data.siteName, defaults.siteName),
    siteDescription: text(data.siteDescription, defaults.siteDescription),
    supportEmail: optionalText(data.supportEmail, defaults.supportEmail) || defaults.supportEmail,
    tools: TOOL_KEYS.reduce(
      (tools, key) => {
        tools[key] = bool(rawTools[key], defaults.tools[key]);
        return tools;
      },
      {} as Record<AppToolKey, boolean>,
    ),
    seo: {
      home: seoPage('home'),
      pricing: seoPage('pricing'),
      faq: seoPage('faq'),
      keywords: optionalText(rawSeo.keywords, defaults.seo.keywords),
    },
  };
}

export function isToolEnabled(settings: AppSettings, key: AppToolKey): boolean {
  return settings.tools[key] !== false;
}

const PLAN_VIEW_TOOLS: Record<string, AppToolKey> = {
  watchlist: 'investments',
  scan: 'receiptScanner',
  reports: 'reports',
  worth: 'reports',
  forecasts: 'reports',
  customReporting: 'reports',
  runway: 'calculators',
  growth: 'calculators',
  goalRoadmap: 'aiAssistant',
  deepDive: 'aiAssistant',
  portfolioXray: 'aiAssistant',
  debtOptimizer: 'aiAssistant',
  advisorReport: 'aiAssistant',
  calculators: 'calculators',
};

export function toolForPlanView(view: string): AppToolKey | null {
  if (isUltraView(view)) return ultraCatalog[view][2];
  return PLAN_VIEW_TOOLS[view] ?? null;
}

/** Map a dashboard navigation link to the tool setting that controls it. */
export function requiredToolForHref(href: string): AppToolKey | null {
  const [pathname, search = ''] = href.split('?');
  if (pathname === '/dashboard/assistant') return 'aiAssistant';
  if (pathname === '/dashboard/investments') return 'investments';
  if (pathname === '/dashboard/budgets') return 'budgets';
  if (pathname === '/dashboard/plan') {
    const view = new URLSearchParams(search).get('view') || 'accounts';
    return toolForPlanView(view);
  }
  return null;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { pages, publicMetadata } from '../src/lib/seo';
import {
  defaultAppSettings,
  isToolEnabled,
  normalizeAppSettings,
  requiredToolForHref,
  TOOL_DEFINITIONS,
  toolForPlanView,
} from '../src/lib/app-settings';

test('default settings keep tools enabled and derive billing from the environment flag', () => {
  const previous = process.env.NEXT_PUBLIC_BILLING;
  try {
    delete process.env.NEXT_PUBLIC_BILLING;
    assert.equal(defaultAppSettings().billingEnabled, false);
    process.env.NEXT_PUBLIC_BILLING = 'true';
    assert.equal(defaultAppSettings().billingEnabled, true);
    process.env.NEXT_PUBLIC_BILLING = 'false';
    assert.equal(defaultAppSettings().billingEnabled, false);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_BILLING;
    else process.env.NEXT_PUBLIC_BILLING = previous;
  }
  const settings = defaultAppSettings();
  assert.equal(settings.siteName, 'FinKeep');
  for (const tool of TOOL_DEFINITIONS) {
    assert.equal(isToolEnabled(settings, tool.key), true);
  }
});

test('normalizing partial settings keeps defaults and preserves explicit false values', () => {
  const settings = normalizeAppSettings({
    siteName: '  Acme Finance  ',
    description: 'ignored legacy key',
    siteDescription: '',
    supportEmail: '',
    billingEnabled: false,
    tools: { aiAssistant: false, budgets: false, investments: true },
    seo: {
      home: { title: '  Custom home  ', description: '' },
      pricing: { description: 'Custom pricing description' },
    },
  });
  const defaults = defaultAppSettings();
  assert.equal(settings.siteName, 'Acme Finance');
  assert.equal(settings.siteDescription, defaults.siteDescription);
  assert.equal(settings.supportEmail, defaults.supportEmail);
  assert.equal(settings.billingEnabled, false);
  assert.equal(settings.tools.aiAssistant, false);
  assert.equal(settings.tools.budgets, false);
  assert.equal(settings.tools.investments, true);
  assert.equal(settings.tools.reports, true);
  assert.equal(settings.seo.home.title, 'Custom home');
  assert.equal(settings.seo.home.description, defaults.seo.home.description);
  assert.equal(settings.seo.pricing.title, defaults.seo.pricing.title);
  assert.equal(settings.seo.pricing.description, 'Custom pricing description');
  assert.equal(settings.seo.keywords, '');
  assert.equal(isToolEnabled(settings, 'aiAssistant'), false);
  assert.equal(isToolEnabled(settings, 'reports'), true);
  assert.deepEqual(normalizeAppSettings(null), defaults);
  assert.deepEqual(normalizeAppSettings({ tools: 'not-an-object', seo: [] }), defaults);
});

test('normalizeAppSettings considers non-boolean values invalid', () => {
  const settings = normalizeAppSettings({
    billingEnabled: 'false',
    tools: { aiAssistant: 0 },
  });
  assert.equal(settings.billingEnabled, defaultAppSettings().billingEnabled);
  assert.equal(settings.tools.aiAssistant, true);
});

test('plan views and navigation links map to the tool toggles', () => {
  assert.equal(toolForPlanView('watchlist'), 'investments');
  assert.equal(toolForPlanView('scan'), 'receiptScanner');
  assert.equal(toolForPlanView('reports'), 'reports');
  assert.equal(toolForPlanView('worth'), 'reports');
  assert.equal(toolForPlanView('calculators'), 'calculators');
  assert.equal(toolForPlanView('accounts'), null);

  assert.equal(requiredToolForHref('/dashboard/assistant'), 'aiAssistant');
  assert.equal(requiredToolForHref('/dashboard/investments'), 'investments');
  assert.equal(requiredToolForHref('/dashboard/budgets'), 'budgets');
  assert.equal(requiredToolForHref('/dashboard/plan?view=scan'), 'receiptScanner');
  assert.equal(requiredToolForHref('/dashboard/plan?view=watchlist'), 'investments');
  assert.equal(requiredToolForHref('/dashboard/plan?view=reports'), 'reports');
  assert.equal(requiredToolForHref('/dashboard/plan?view=calculators'), 'calculators');
  assert.equal(requiredToolForHref('/dashboard/plan?view=accounts'), null);
  assert.equal(requiredToolForHref('/dashboard/pricing'), null);
});

test('public metadata applies saved site name, page SEO and keywords', () => {
  const settings = normalizeAppSettings({
    siteName: 'Ledgerly',
    seo: {
      home: {
        title: 'Ledgerly home title',
        description: 'Ledgerly home description',
      },
      pricing: {
        title: 'Ledgerly pricing title',
        description: 'Ledgerly pricing description',
      },
      faq: {
        title: 'Ledgerly FAQ title',
        description: 'Ledgerly FAQ description',
      },
      keywords: 'budget app, expense tracker',
    },
  });
  for (const path of ['/', '/pricing', '/faq'] as const) {
    const meta = publicMetadata(path, settings);
    const key = path === '/' ? 'home' : path === '/pricing' ? 'pricing' : 'faq';
    assert.equal(meta.title, settings.seo[key].title);
    assert.equal(meta.description, settings.seo[key].description);
    assert.equal(meta.openGraph?.siteName, 'Ledgerly');
    assert.equal(meta.openGraph?.title, settings.seo[key].title);
    const images = meta.openGraph?.images;
    assert.ok(Array.isArray(images));
    assert.equal(images.length, 1);
    assert.deepEqual(meta.keywords, ['budget app', 'expense tracker']);
    assert.equal(meta.alternates?.canonical, new URL(path, 'https://finkeep.app').href);
  }
});

test('public metadata without saved settings still matches the built-in pages', () => {
  for (const path of Object.keys(pages) as (keyof typeof pages)[]) {
    const meta = publicMetadata(path);
    assert.equal(meta.title, pages[path].title);
    assert.equal(meta.description, pages[path].description);
  }
});

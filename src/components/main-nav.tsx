'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  ArrowRightLeft,
  PiggyBank,
  Users,
  AreaChart,
  MessageSquare,
  CreditCard,
  Wallet,
  Landmark,
  FileText,
  Repeat,
  Package,
  NotepadText,
  CalendarDays,
  Target,
  Calculator,
  ScanLine,
  Sparkles,
  Settings,
  LineChart,
  ArrowLeftRight,
  FileBarChart,
  ListChecks,
  History,
  Activity,
  Coins,
  ArrowLeft,
  LockKeyhole,
  ChartPie,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  Crown,
  Gem,
  Search,
  ShieldCheck,
  TrendingUp,
  Wrench,
  X,
} from 'lucide-react';
import type { NavItem } from '@/lib/types';
import { FEATURE_MIN_PLAN, planHas, planName, type PlanFeature, type PlanTier } from '@/lib/plans';
import { useAdmin } from '@/hooks/use-admin';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled, requiredToolForHref } from '@/lib/app-settings';
import { cn } from '@/lib/utils';
import { ultraCatalog, ultraViews } from '@/lib/ultra-catalog';

export const plan = (view: string) => `/dashboard/plan?view=${view}`;
type DashboardItem = NavItem & { feature?: PlanFeature; category?: string };
const categoryIcons = { 'AI insights': Sparkles, Investing: TrendingUp, Planning: Target, 'Family & business': Users };
export const groups: Record<string, DashboardItem[]> = {
  Overview: [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
    { href: plan('accounts'), label: 'Accounts', icon: Wallet },
    { href: '/dashboard/transactions', label: 'Transactions', icon: ArrowRightLeft },
    { href: plan('calendar'), label: 'Calendar', icon: CalendarDays },
  ],
  Planning: [
    { href: '/dashboard/budgets', label: 'Budgets', icon: PiggyBank },
    { href: plan('goals'), label: 'Savings goals', icon: Target },
    { href: plan('recurring'), label: 'Bills & subscriptions', icon: Repeat },
    { href: plan('debts'), label: 'Debt manager', icon: CreditCard },
    { href: plan('splits'), label: 'Split expenses', icon: Users },
  ],
  Wealth: [
    { href: '/dashboard/investments', label: 'Investments', icon: AreaChart },
    { href: plan('watchlist'), label: 'Watchlist', icon: ListChecks },
    { href: plan('worth'), label: 'Net worth', icon: LineChart },
    { href: plan('reports'), label: 'Reports', icon: FileBarChart },
  ],
  Tools: [
    { href: '/dashboard/assistant', label: 'FinKeep AI', icon: Sparkles },
    { href: plan('calculators'), label: 'Calculators', icon: Calculator },
    { href: plan('scan'), label: 'Receipt scanner', icon: ScanLine },
    { href: plan('transfers'), label: 'Transfers', icon: ArrowLeftRight },
  ],
  'Pro tools': [
    { href: plan('forecasts'), label: 'Scenario Lab', icon: LineChart, feature: 'forecasts' },
    { href: plan('goalRoadmap'), label: 'Goal Roadmap', icon: Target, feature: 'goalRoadmap' },
    { href: plan('deepDive'), label: 'Spending Deep Dive', icon: ChartPie, feature: 'deepDive' },
    { href: plan('portfolioXray'), label: 'Portfolio X-ray', icon: AreaChart, feature: 'portfolioXray' },
    { href: plan('debtOptimizer'), label: 'Debt optimizer', icon: CreditCard, feature: 'debtOptimizer' },
    { href: plan('advisorReport'), label: 'Advisor report', icon: FileText, feature: 'advisorReport' },
  ],
  'Ultra tools': [
    { href: plan('runway'), label: 'Cash runway', icon: ShieldCheck, feature: 'runway' },
    { href: plan('growth'), label: 'Investment growth', icon: TrendingUp, feature: 'growth' },
    { href: plan('customReporting'), label: 'Custom reports', icon: SlidersHorizontal, feature: 'customReporting' },
    ...ultraViews.map(view => {
      const [label, category] = ultraCatalog[view];
      return { href: plan(view), label, category, icon: categoryIcons[category], feature: 'ultraToolkit' as const };
    }),
  ],
  Account: [
    { href: '/dashboard/profile', label: 'Settings', icon: Settings },
    { href: '/dashboard/pricing', label: 'Plans & pricing', icon: CreditCard },
  ],
};

export const adminGroups: Record<string, NavItem[]> = {
  Workspace: [
    { href: '/admin', label: 'Overview', icon: LayoutGrid },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/messages', label: 'Inbox', icon: MessageSquare },
    { href: '/admin/sessions', label: 'Sessions', icon: Activity },
  ],
  Finance: [
    { href: '/admin/transactions', label: 'Transactions', icon: Wallet },
    { href: '/admin/budgets', label: 'Budgets', icon: Landmark },
    { href: '/admin/investments', label: 'Investments', icon: AreaChart },
    { href: '/admin/assets', label: 'Asset prices', icon: Coins },
  ],
  Billing: [
    { href: '/admin/plans', label: 'Plans', icon: FileText },
    { href: '/admin/subscriptions', label: 'Subscriptions', icon: Repeat },
    { href: '/admin/payments', label: 'Payments', icon: Package },
  ],
  Administration: [
    { href: '/admin/settings', label: 'Settings', icon: Settings },
    { href: '/admin/content', label: 'Site content', icon: NotepadText },
    { href: '/admin/history', label: 'Activity log', icon: History },
  ],
};

export function navigationAccess(item: DashboardItem, tier: PlanTier) {
  const required = item.feature && !planHas(tier, item.feature) ? FEATURE_MIN_PLAN[item.feature] : null;
  return { href: required ? '/dashboard/pricing' : item.href, required };
}

export function PlanLock({ required }: { required: PlanTier }) {
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-1 text-[10px] font-semibold leading-none text-muted-foreground">
      <LockKeyhole size={11} aria-hidden />
      <span className="sr-only">Requires</span>{planName(required)}
    </span>
  );
}

const sections = [
  { name: 'Planning', icon: Target, color: 'bg-blue-100 text-blue-700 dark:bg-blue-400/15 dark:text-blue-300' },
  { name: 'Wealth', icon: TrendingUp, color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300' },
  { name: 'Tools', icon: Wrench, color: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300' },
  { name: 'Pro tools', icon: Gem, color: 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300' },
  { name: 'Ultra tools', icon: Crown, color: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300' },
];

type NavProps = { onNavigate?: () => void; view?: string; tier?: PlanTier };

function DashboardNav({ onNavigate, tier = 'free', active }: NavProps & { active: (href: string) => boolean }) {
  const { settings } = useAppSettings();
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const current = sections.find(({ name }) => groups[name].some(item => active(item.href)))?.name;
  const activeUltra = groups['Ultra tools'].find(item => active(item.href));
  const category = activeUltra?.category;
  const [openCategory, setOpenCategory] = useState(category);
  useEffect(() => { setOpenCategory(category); }, [category]);
  const [expanded, expand] = useState(current);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { expand(current); setQuery(''); }, [current]);
  useEffect(() => {
    const container = list.current;
    if (!container) return;
    if (search) {
      container.scrollTop = 0;
      return;
    }
    const section = container.querySelector('button[aria-expanded="true"] + div');
    const categoryPanel = section?.querySelector('[data-expanded-category]');
    const target = section ? categoryPanel?.querySelector('[aria-current="page"]') ?? categoryPanel ?? section.querySelector('[aria-current="page"]') ?? section
      : container.querySelector('[aria-current="page"]');
    if (!target) return;
    const bounds = container.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    if (rect.bottom > bounds.bottom) container.scrollTop += Math.min(rect.bottom - bounds.bottom + 8, rect.top - bounds.top - 52);
    else if (rect.top < bounds.top) container.scrollTop += rect.top - bounds.top;
  }, [expanded, search, openCategory, activeUltra]);

  function available(item: DashboardItem) {
    const tool = requiredToolForHref(item.href);
    return !tool || isToolEnabled(settings, tool);
  }
  function link(item: DashboardItem, nested = false) {
    const { href, required } = navigationAccess(item, tier);
    const selected = active(item.href);
    return (
      <Link key={item.href} href={href} aria-current={selected ? 'page' : undefined}
        onClick={() => { setQuery(''); onNavigate?.(); }}
        title={required ? `Unlock ${item.label} with ${planName(required)}` : undefined}
        className={cn(
          'group flex items-center rounded-xl font-medium focus-visible:ring-2 focus-visible:ring-primary',
          nested ? 'min-h-10 px-2 gap-2 text-[13px]' : 'min-h-11 px-3 gap-3 text-sm',
          selected ? 'bg-emerald-800 text-white shadow-sm dark:bg-emerald-300 dark:text-emerald-950'
            : 'text-foreground/80 hover:bg-muted hover:text-foreground',
        )}>
        <item.icon className={cn('shrink-0', nested ? 'size-4' : 'size-[18px]', !selected && 'text-muted-foreground group-hover:text-primary')} />
        <span>{item.label}</span>
        {required ? <PlanLock required={required} /> : selected && <span className="ml-auto size-1.5 rounded-full bg-current" />}
      </Link>
    );
  }
  const matches = Object.entries(groups).flatMap(([name, items]) =>
    items.filter(item => available(item) && `${name} ${item.category ?? ''} ${item.label}`.toLowerCase().includes(search)));
  return (
    <nav aria-label="Dashboard navigation" className="flex h-full min-h-0 flex-col bg-card">
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-2 rounded-xl border bg-background px-3 text-muted-foreground focus-within:ring-2 focus-within:ring-primary">
          <Search size={16} />
          <input aria-label="Filter navigation" placeholder="Find a tool…" value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); } }}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
          {query && <button aria-label="Clear filter" onClick={() => setQuery('')}><X size={16} /></button>}
        </div>
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-1 [scrollbar-width:thin] [scrollbar-color:var(--nav-thumb)_transparent] [--nav-thumb:hsl(var(--border))]">
        {search ? (
          matches.length ? matches.map(item => link(item)) : <p className="hint p-3">No matching tools.</p>
        ) : (
          <>
            <div className="space-y-0.5">{groups.Overview.filter(available).map(item => link(item))}</div>
            <div className="mx-3 my-4 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">
              Explore <span className="h-px flex-1 bg-border" />
            </div>
            {sections.map(({ name, icon: Icon, color }) => {
              const items = groups[name].filter(available);
              if (!items.length) return null;
              const open = expanded === name;
              return (
                <div key={name}>
                  <button type="button" aria-expanded={open} onClick={() => expand(open ? undefined : name)}
                    className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-2 text-sm font-semibold hover:bg-muted', current === name && 'text-primary')}>
                    <span className={cn('grid size-8 place-items-center rounded-[10px]', color)}><Icon size={17} /></span>
                    {name}
                    <span className="ml-auto text-xs font-medium text-muted-foreground">
                      {items.every(item => navigationAccess(item, tier).required)
                        ? <><LockKeyhole size={13} /><span className="sr-only">Locked</span></> : items.length}
                    </span>
                    <ChevronDown size={15} className={cn('text-muted-foreground motion-safe:transition-transform', open && 'rotate-180')} />
                  </button>
                  {open && <div className="ml-6 my-1 border-l pl-2 motion-safe:animate-in motion-safe:fade-in">
                    {items.filter(item => !item.category).map(item => link(item, true))}
                    {Object.entries(categoryIcons).map(([label, CategoryIcon]) => {
                      const members = items.filter(item => item.category === label);
                      if (!members.length) return null;
                      const show = openCategory === label;
                      return <div key={label} data-expanded-category={show ? '' : undefined}>
                        <button className={cn('flex w-full items-center gap-2 rounded-xl py-3 px-2 text-[13px] font-semibold hover:bg-muted', category === label && 'text-primary')}
                          aria-expanded={show} onClick={() => setOpenCategory(show ? undefined : label)}>
                          <CategoryIcon size={16} className="text-muted-foreground" />
                          {label}
                          <ChevronDown size={14} className={cn('ml-auto text-muted-foreground', show && 'rotate-180')} />
                        </button>
                        {show && <div className="rounded-xl bg-muted/40">{members.map(item => link(item,true))}</div>}
                      </div>;
                    })}
                  </div>}
                </div>
              );
            })}
          </>
        )}
      </div>
      <div className="border-t p-3 space-y-1">
        {link(groups.Account[0])}
        <Link href="/dashboard/pricing" onClick={onNavigate} aria-current={active('/dashboard/pricing') ? 'page' : undefined}
          className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-950 to-emerald-700 px-3 py-3 text-white hover:brightness-110">
          <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-emerald-100"><Crown size={19} /></span>
          <span className="flex-1"><strong className="block text-sm">{planName(tier)} access</strong>
            <span className="block text-xs text-emerald-100">Plans &amp; pricing</span>
          </span>
          <ChevronRight size={17} />
        </Link>
      </div>
    </nav>
  );
}

export function MainNav({ onNavigate, view, tier = 'free' }: NavProps) {
  const pathname = usePathname();
  const { isAdmin } = useAdmin();

  const isRouteActive = (href: string) => {
    if (href.includes('?')) return pathname === '/dashboard/plan' && href === plan(view || 'accounts');
    if (href === '/dashboard' || href === '/admin') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  if (!pathname.startsWith('/admin')) return <DashboardNav active={isRouteActive} tier={tier} onNavigate={onNavigate} />;
  const renderNavItems = (items: NavItem[]) =>
    items.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isRouteActive(item.href) ? 'page' : undefined}
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary',
          isRouteActive(item.href) && 'bg-accent text-primary',
        )}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        <span>{item.label}</span>
      </Link>
    ));

  return (
    <nav className="grid items-start px-2 text-sm font-medium lg:px-4 gap-2 py-4">
      {isAdmin && (
        <>
          {Object.entries(adminGroups).map(([label, links]) => (
            <div key={label}>
              <h3 className="px-3 mt-3 mb-1 text-[10px] tracking-[.15em] uppercase font-semibold text-muted-foreground">
                {label}
              </h3>
              {renderNavItems(links)}
            </div>
          ))}
          <Link className="flex gap-2 items-center p-3 border-t mt-3 hover:text-primary" href="/dashboard">
            <ArrowLeft size={16} />
            Personal dashboard
          </Link>
        </>
      )}
    </nav>
  );
}

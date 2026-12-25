'use client';

import Link from 'next/link';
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
} from 'lucide-react';
import type { NavItem } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled, requiredToolForHref } from '@/lib/app-settings';
import { cn } from '@/lib/utils';

export const plan = (view: string) => `/dashboard/plan?view=${view}`;
export const groups: Record<string, NavItem[]> = {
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
    { href: plan('worth'), label: 'Net worth & forecast', icon: LineChart },
    { href: plan('reports'), label: 'Reports', icon: FileBarChart },
  ],
  Tools: [
    { href: '/dashboard/assistant', label: 'FinKeep AI', icon: Sparkles },
    { href: plan('calculators'), label: 'Calculators', icon: Calculator },
    { href: plan('scan'), label: 'Receipt scanner', icon: ScanLine },
    { href: plan('transfers'), label: 'Transfers', icon: ArrowLeftRight },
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

export function MainNav({ onNavigate, view }: { onNavigate?: () => void; view?: string }) {
  const pathname = usePathname();
  const { isAdmin } = useAdmin();
  const { settings } = useAppSettings();

  const isRouteActive = (href: string) => {
    if (href.includes('?')) return pathname === '/dashboard/plan' && href === plan(view || 'accounts');
    if (href === '/dashboard' || href === '/admin') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  const renderNavItems = (items: NavItem[], filterTools = false) =>
    items
      .filter((item) => {
        if (!filterTools) return true;
        const tool = requiredToolForHref(item.href);
        return !tool || isToolEnabled(settings, tool);
      })
      .map((item) => (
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
        <item.icon className="h-4 w-4" />
        {item.label}
      </Link>
    ));

  return (
    <nav className="grid items-start px-2 text-sm font-medium lg:px-4 gap-2 py-4">
      {!pathname.startsWith('/admin') &&
        Object.entries(groups).map(([name, items]) => (
          <div key={name}>
            <h3 className="px-3 mt-2 mb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-[.15em]">
              {name}
            </h3>
            {renderNavItems(items, true)}
          </div>
        ))}

      {isAdmin && pathname.startsWith('/admin') && (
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

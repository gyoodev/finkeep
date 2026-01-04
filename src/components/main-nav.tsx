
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
} from 'lucide-react';
import type { NavItem } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import { cn } from '@/lib/utils';


const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { href: '/dashboard/transactions', label: 'Transactions', icon: ArrowRightLeft },
  { href: '/dashboard/budgets', label: 'Budgets', icon: PiggyBank },
  { href: '/dashboard/investments', label: 'Investments', icon: AreaChart },
  { href: '/dashboard/pricing', label: 'Pricing', icon: CreditCard },
];

const adminNavItems: NavItem[] = [
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/messages', label: 'Messages', icon: MessageSquare },
    { href: '/admin/transactions', label: 'Transactions', icon: Wallet },
    { href: '/admin/budgets', label: 'Budgets', icon: Landmark },
    { href: '/admin/investments', label: 'Investments', icon: AreaChart },
    { href: '/admin/plans', label: 'Plans', icon: FileText },
    { href: '/admin/content', label: 'Content', icon: NotepadText },
    { href: '/admin/subscriptions', label: 'Subscriptions', icon: Repeat },
    { href: '/admin/payments', label: 'Payments', icon: Package },
]

export function MainNav() {
  const pathname = usePathname();
  const { isAdmin } = useAdmin();

  const isRouteActive = (href: string) => {
    if (href === '/dashboard' || href === '/admin') {
        return pathname === href;
    }
    return pathname.startsWith(href);
  }

  const renderNavItems = (items: NavItem[]) => (
    items.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary",
            isRouteActive(item.href) && "bg-muted text-primary"
        )}
      >
        <item.icon className="h-4 w-4" />
        {item.label}
      </Link>
    ))
  );

  return (
    <nav className="grid items-start px-2 text-sm font-medium lg:px-4 gap-2 py-4">
        <div className="flex flex-col gap-2">
            <h3 className="px-3 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider">Dashboard</h3>
            {renderNavItems(navItems)}
        </div>
        
        {isAdmin && (
            <div className="flex flex-col gap-2 mt-4">
                 <h3 className="px-3 text-xs font-semibold text-muted-foreground/70 uppercase tracking-wider">Admin</h3>
                {renderNavItems(adminNavItems)}
            </div>
        )}
    </nav>
  );
}

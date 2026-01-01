
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import {
  LayoutGrid,
  ArrowRightLeft,
  PiggyBank,
  Bot,
  User,
  Shield,
} from 'lucide-react';
import type { NavItem } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { href: '/dashboard/transactions', label: 'Transactions', icon: ArrowRightLeft },
  { href: '/dashboard/budgets', label: 'Budgets', icon: PiggyBank },
  { href: '/dashboard/assistant', label: 'AI Assistant', icon: Bot },
  { href: '/dashboard/profile', label: 'Profile', icon: User },
  { href: '/dashboard/admin', label: 'Admin', icon: Shield, adminOnly: true },
];

export function MainNav() {
  const pathname = usePathname();
  const { isAdmin } = useAdmin();

  return (
    <SidebarMenu>
      {navItems.map((item) => {
        if (item.adminOnly && !isAdmin) {
          return null;
        }
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              isActive={pathname === item.href}
              tooltip={item.label}
            >
              <Link href={item.href}>
                <item.icon />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

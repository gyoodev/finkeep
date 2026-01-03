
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
  User,
  Shield,
  Users,
  AreaChart,
  MessageSquare,
} from 'lucide-react';
import type { NavItem } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from './ui/accordion';
import { cn } from '@/lib/utils';

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { href: '/dashboard/transactions', label: 'Transactions', icon: ArrowRightLeft },
  { href: '/dashboard/budgets', label: 'Budgets', icon: PiggyBank },
  { href: '/dashboard/investments', label: 'Investments', icon: AreaChart },
];

const adminNavItems: NavItem[] = [
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/messages', label: 'Messages', icon: MessageSquare },
]

export function MainNav() {
  const pathname = usePathname();
  const { isAdmin } = useAdmin();

  const isRouteActive = (href: string) => {
    // For dashboard, only activate if it's the exact path
    if (href === '/dashboard' || href === '/admin') {
        return pathname === href;
    }
    // For other routes, check if the pathname starts with the href
    return pathname.startsWith(href);
  }

  return (
    <SidebarMenu>
      {navItems.map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
            asChild
            isActive={isRouteActive(item.href)}
            tooltip={item.label}
          >
            <Link href={item.href}>
              <item.icon />
              <span>{item.label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      {isAdmin && (
        <Accordion type="single" collapsible className="w-full" defaultValue={pathname.startsWith('/admin') ? 'item-1' : undefined}>
            <AccordionItem value="item-1" className="border-none">
                <AccordionTrigger 
                    className={cn(
                        "flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm outline-none ring-sidebar-ring transition-[width,height,padding] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50",
                        "group-has-[[data-sidebar=menu-action]]/menu-item:pr-8 aria-disabled:pointer-events-none aria-disabled:opacity-50",
                        pathname.startsWith('/admin') && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                        "group-data-[collapsible=icon]:!size-8 group-data-[collapsible=icon]:!p-2 [&>span:last-child]:truncate [&>svg]:size-4 [&>svg]:shrink-0"
                    )}
                >
                     <div className="flex items-center gap-2">
                        <Shield />
                        <span className="group-data-[collapsible=icon]:hidden">Admin</span>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="p-0 pl-6 group-data-[collapsible=icon]:hidden">
                     <SidebarMenu className="mt-2">
                        {adminNavItems.map((item) => (
                            <SidebarMenuItem key={item.href}>
                                <SidebarMenuButton
                                asChild
                                isActive={isRouteActive(item.href)}
                                tooltip={item.label}
                                >
                                <Link href={item.href}>
                                    <item.icon />
                                    <span>{item.label}</span>
                                </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        ))}
                    </SidebarMenu>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
      )}
    </SidebarMenu>
  );
}

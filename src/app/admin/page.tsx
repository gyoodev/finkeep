
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, MessageSquare, Wallet, Landmark, AreaChart, FileText, Repeat, Package } from 'lucide-react';
import Link from 'next/link';

const adminLinks = [
    { href: '/admin/users', title: 'Users', description: 'Manage all registered users.', icon: Users },
    { href: '/admin/messages', title: 'Messages', description: 'View contact form submissions.', icon: MessageSquare },
    { href: '/admin/transactions', title: 'Transactions', description: 'Browse all user transactions.', icon: Wallet },
    { href: '/admin/budgets', title: 'Budgets', description: 'View all user-created budgets.', icon: Landmark },
    { href: '/admin/investments', title: 'Investments', description: 'Oversee all user investments.', icon: AreaChart },
    { href: '/admin/plans', title: 'Plans', description: 'Manage subscription plans.', icon: FileText },
    { href: '/admin/subscriptions', title: 'Subscriptions', description: 'View all active subscriptions.', icon: Repeat },
    { href: '/admin/payments', title: 'Payments', description: 'Review payment history.', icon: Package },
]

export default function AdminPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Admin Dashboard</h1>
                <p className="text-muted-foreground">
                    Welcome to the admin control center.
                </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                 {adminLinks.map((link) => (
                    <Card key={link.href}>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle>{link.title}</CardTitle>
                                <link.icon className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <CardDescription>
                                {link.description}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                           <Link href={link.href} className="text-sm font-medium text-primary hover:underline">
                             View {link.title}
                           </Link>
                        </CardContent>
                    </Card>
                 ))}
            </div>
        </div>
    );
}

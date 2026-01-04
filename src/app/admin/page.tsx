
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, MessageSquare, Wallet, Landmark, AreaChart, FileText, Repeat, Package } from 'lucide-react';
import Link from 'next/link';
import { useFirestore, useMemoFirebase, useLiveCollection } from '@/firebase';
import { collection, collectionGroup, query } from 'firebase/firestore';
import type { UserProfile, ContactMessage, Transaction, Budget, Investment } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';

const adminLinks = [
    { href: '/admin/users', title: 'Users', description: 'Manage all registered users.', icon: Users, collectionName: 'users' },
    { href: '/admin/messages', title: 'Messages', description: 'View contact form submissions.', icon: MessageSquare, collectionName: 'messages' },
    { href: '/admin/transactions', title: 'Transactions', description: 'Browse all user transactions.', icon: Wallet, collectionName: 'transactions' },
    { href: '/admin/budgets', title: 'Budgets', description: 'View all user-created budgets.', icon: Landmark, collectionName: 'budgets' },
    { href: '/admin/investments', title: 'Investments', description: 'Oversee all user investments.', icon: AreaChart, collectionName: 'investments' },
    { href: '/admin/plans', title: 'Plans', description: 'Manage subscription plans.', icon: FileText },
    { href: '/admin/subscriptions', title: 'Subscriptions', description: 'View all active subscriptions.', icon: Repeat },
    { href: '/admin/payments', title: 'Payments', description: 'Review payment history.', icon: Package },
]

export default function AdminPage() {
    const firestore = useFirestore();
    const { isAdmin, isLoading: isAdminLoading } = useAdmin();

    const usersQuery = useMemoFirebase(() => firestore ? query(collection(firestore, "users")) : null, [firestore]);
    
    const messagesQuery = useMemoFirebase(() => {
        if (!firestore || !isAdmin) return null; // Only fetch if user is admin
        return query(collection(firestore, "contactMessages"));
    }, [firestore, isAdmin]);

    const transactionsQuery = useMemoFirebase(() => firestore ? query(collectionGroup(firestore, "transactions")) : null, [firestore]);
    const budgetsQuery = useMemoFirebase(() => firestore ? query(collectionGroup(firestore, "budgets")) : null, [firestore]);
    const investmentsQuery = useMemoFirebase(() => firestore ? query(collectionGroup(firestore, "investments")) : null, [firestore]);

    const { data: users, isLoading: usersLoading } = useLiveCollection<UserProfile>(usersQuery);
    const { data: messages, isLoading: messagesLoading } = useLiveCollection<ContactMessage>(messagesQuery);
    const { data: transactions, isLoading: transactionsLoading } = useLiveCollection<Transaction>(transactionsQuery);
    const { data: budgets, isLoading: budgetsLoading } = useLiveCollection<Budget>(budgetsQuery);
    const { data: investments, isLoading: investmentsLoading } = useLiveCollection<Investment>(investmentsQuery);

    const counts = {
        users: users?.length ?? 0,
        messages: messages?.length ?? 0,
        transactions: transactions?.length ?? 0,
        budgets: budgets?.length ?? 0,
        investments: investments?.length ?? 0,
    };

    const isLoading = isAdminLoading || usersLoading || (isAdmin && messagesLoading) || transactionsLoading || budgetsLoading || investmentsLoading;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Admin Dashboard</h1>
                <p className="text-muted-foreground">
                    Welcome to the admin control center.
                </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                 {adminLinks.map((link) => {
                    const count = link.collectionName ? counts[link.collectionName as keyof typeof counts] : null;
                    let showLoading = isLoading && link.collectionName;
                    
                    if (link.collectionName === 'messages') {
                        showLoading = isAdminLoading || (isAdmin && messagesLoading);
                    }

                    return (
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
                            <CardContent className="flex items-center justify-between">
                               <Link href={link.href} className="text-sm font-medium text-primary hover:underline">
                                 View {link.title}
                               </Link>
                               {link.collectionName && (
                                 showLoading ? <Skeleton className="h-6 w-10 rounded-full" /> : <Badge variant="secondary">{count}</Badge>
                               )}
                            </CardContent>
                        </Card>
                    )
                 })}
            </div>
        </div>
    );
}

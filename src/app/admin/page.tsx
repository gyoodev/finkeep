
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, MessageSquare, Wallet, Landmark, AreaChart, FileText, Repeat, Package, NotepadText } from 'lucide-react';
import Link from 'next/link';
import { useFirestore } from '@/firebase';
import { collection, collectionGroup, query, getDocs } from 'firebase/firestore';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdmin } from '@/hooks/use-admin';
import { useEffect, useState } from 'react';

const adminLinks = [
    { href: '/admin/users', title: 'Users', description: 'Manage all registered users.', icon: Users, collectionName: 'users' },
    { href: '/admin/messages', title: 'Messages', description: 'View contact form submissions.', icon: MessageSquare, collectionName: 'messages' },
    { href: '/admin/transactions', title: 'Transactions', description: 'Browse all user transactions.', icon: Wallet, collectionName: 'transactions' },
    { href: '/admin/budgets', title: 'Budgets', description: 'View all user-created budgets.', icon: Landmark, collectionName: 'budgets' },
    { href: '/admin/investments', title: 'Investments', description: 'Oversee all user investments.', icon: AreaChart, collectionName: 'investments' },
    { href: '/admin/plans', title: 'Plans', description: 'Manage subscription plans.', icon: FileText },
    { href: '/admin/content', title: 'Content', description: 'Edit legal & FAQ pages.', icon: NotepadText },
    { href: '/admin/subscriptions', title: 'Subscriptions', description: 'View all active subscriptions.', icon: Repeat },
    { href: '/admin/payments', title: 'Payments', description: 'Review payment history.', icon: Package },
]

type Counts = {
    users: number;
    messages: number;
    transactions: number;
    budgets: number;
    investments: number;
};

export default function AdminPage() {
    const firestore = useFirestore();
    const { isAdmin, isLoading: isAdminLoading } = useAdmin();
    const [counts, setCounts] = useState<Counts>({
        users: 0,
        messages: 0,
        transactions: 0,
        budgets: 0,
        investments: 0,
    });
    const [countsLoading, setCountsLoading] = useState(true);

    useEffect(() => {
        if (isAdmin && firestore) {
            const fetchCounts = async () => {
                setCountsLoading(true);
                try {
                    const usersQuery = query(collection(firestore, "users"));
                    const messagesQuery = query(collection(firestore, "contactMessages"));
                    const transactionsQuery = query(collectionGroup(firestore, "transactions"));
                    const budgetsQuery = query(collectionGroup(firestore, "budgets"));
                    const investmentsQuery = query(collectionGroup(firestore, "investments"));

                    const [
                        usersSnapshot, 
                        messagesSnapshot, 
                        transactionsSnapshot, 
                        budgetsSnapshot, 
                        investmentsSnapshot
                    ] = await Promise.all([
                        getDocs(usersQuery),
                        getDocs(messagesQuery),
                        getDocs(transactionsQuery),
                        getDocs(budgetsQuery),
                        getDocs(investmentsQuery)
                    ]);
                    
                    setCounts({
                        users: usersSnapshot.size,
                        messages: messagesSnapshot.size,
                        transactions: transactionsSnapshot.size,
                        budgets: budgetsSnapshot.size,
                        investments: investmentsSnapshot.size,
                    });
                } catch (error) {
                    console.error("Error fetching admin counts:", error);
                } finally {
                    setCountsLoading(false);
                }
            };
            fetchCounts();
        } else if (!isAdminLoading) {
            setCountsLoading(false);
        }
    }, [isAdmin, isAdminLoading, firestore]);

    const isLoading = isAdminLoading || countsLoading;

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
                                 isLoading ? <Skeleton className="h-6 w-10 rounded-full" /> : <Badge variant="secondary">{count}</Badge>
                               )}
                            </CardContent>
                        </Card>
                    )
                 })}
            </div>
        </div>
    );
}

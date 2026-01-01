
'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getCategoryIcon } from '@/lib/data';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowUpRight } from 'lucide-react';
import { useCollection, useUser, useMemoFirebase, useFirestore } from '@/firebase';
import type { Transaction } from '@/lib/types';
import { collection, query, orderBy, limit } from 'firebase/firestore';

export function RecentTransactions() {
  const { user } = useUser();
  const firestore = useFirestore();

  const transactionsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(
      collection(firestore, `users/${user.uid}/userProfiles/${user.uid}/transactions`),
      orderBy("date", "desc"),
      limit(5)
    );
  }, [firestore, user]);

  const { data: recentTransactions, isLoading } = useCollection<Transaction>(transactionsQuery);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center">
        <div className="grid gap-2">
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Your 5 most recent transactions.</CardDescription>
        </div>
        <Button asChild size="sm" className="ml-auto gap-1">
            <Link href="/dashboard/transactions">
                View All
                <ArrowUpRight className="h-4 w-4" />
            </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Description</TableHead>
              <TableHead className="hidden sm:table-cell">Type</TableHead>
              <TableHead className="hidden sm:table-cell">Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={4} className='text-center'>Loading...</TableCell></TableRow>}
            {!isLoading && recentTransactions?.map((transaction) => {
              const Icon = getCategoryIcon(transaction.category);
              return (
              <TableRow key={transaction.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="p-2 bg-muted rounded-md hidden sm:block">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </span>
                    <div className="font-medium">{transaction.description}</div>
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <Badge variant={transaction.type === 'Income' ? 'default' : 'secondary'} className={transaction.type === 'Income' ? 'bg-green-100 text-green-800' : ''}>
                    {transaction.type}
                  </Badge>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{transaction.category}</TableCell>
                <TableCell
                  className={`text-right font-medium ${
                    transaction.type === 'Income' ? 'text-green-600' : ''
                  }`}
                >
                  {transaction.type === 'Income' ? '+' : '-'}
                  {formatCurrency(transaction.amount)}
                </TableCell>
              </TableRow>
            )})}
             {!isLoading && (!recentTransactions || recentTransactions.length === 0) && (
              <TableRow>
                <TableCell colSpan={4} className="text-center h-24">
                  No transactions found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

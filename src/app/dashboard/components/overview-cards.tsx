
'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Landmark, Wallet } from 'lucide-react';
import { useCollection, useUser, useMemoFirebase, useFirestore } from '@/firebase';
import type { Transaction } from '@/lib/types';
import { collection, query, where, Timestamp } from 'firebase/firestore';
import { useMemo } from 'react';

export function OverviewCards() {
  const { user } = useUser();
  const firestore = useFirestore();

  const startOfMonth = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  }, []);

  const transactionsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(
      collection(firestore, `users/${user.uid}/userProfiles/${user.uid}/transactions`),
      where("date", ">=", startOfMonth)
    );
  }, [firestore, user, startOfMonth]);

  const { data: transactions, isLoading } = useCollection<Transaction>(transactionsQuery);

  const { totalIncome, totalExpenses, balance } = useMemo(() => {
    if (!transactions) return { totalIncome: 0, totalExpenses: 0, balance: 0 };
    
    const income = transactions
      .filter((t) => t.type === 'Income')
      .reduce((acc, t) => acc + t.amount, 0);

    const expenses = transactions
      .filter((t) => t.type === 'Expense')
      .reduce((acc, t) => acc + t.amount, 0);

    return { totalIncome: income, totalExpenses: expenses, balance: income - expenses };
  }, [transactions]);


  // Placeholder for savings, can be fetched from another collection later
  const totalSavings = 12500;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };
  
  if (isLoading) {
      return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
            <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
            <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
            <Card><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>
        </div>
      )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Income</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground text-green-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(totalIncome)}</div>
          <p className="text-xs text-muted-foreground">this month</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
          <TrendingDown className="h-4 w-4 text-muted-foreground text-red-500" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(totalExpenses)}</div>
          <p className="text-xs text-muted-foreground">this month</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Balance</CardTitle>
          <Wallet className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className={`text-2xl font-bold ${balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCurrency(balance)}</div>
          <p className="text-xs text-muted-foreground">this month</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Savings</CardTitle>
          <Landmark className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{formatCurrency(totalSavings)}</div>
          <p className="text-xs text-muted-foreground">Your total savings progress</p>
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import * as React from 'react';
import { Pie, PieChart, Cell } from 'recharts';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { useLiveCollection, useUser, useMemoFirebase, useFirestore } from '@/firebase';
import type { Transaction } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';
import { useMemo } from 'react';
import { DatabaseZap } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

const chartConfig = {
  amount: {
    label: 'Amount (USD)',
  },
  Food: { label: 'Food', color: 'hsl(var(--chart-1))' },
  Transport: { label: 'Transport', color: 'hsl(var(--chart-2))' },
  Housing: { label: 'Housing', color: 'hsl(var(--chart-3))' },
  Entertainment: { label: 'Entertainment', color: 'hsl(var(--chart-4))' },
  Shopping: { label: 'Shopping', color: 'hsl(var(--chart-5))' },
  Other: { label: 'Other', color: 'hsl(var(--chart-1))' },
};

export function SpendingByCategoryChart() {
  const { user } = useUser();
  const firestore = useFirestore();

  const startOfMonth = React.useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  }, []);

  const transactionsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(
      collection(firestore, "users", user.uid, "transactions"),
      where("type", "==", "Expense"),
      where("date", ">=", startOfMonth)
    );
  }, [firestore, user, startOfMonth]);

  const { data: transactions, isLoading } = useLiveCollection<Transaction>(transactionsQuery);

  const chartData = useMemo(() => {
    if (!transactions) return [];

    const categoryTotals = transactions.reduce((acc, transaction) => {
      const { category, amount } = transaction;
      if (!acc[category]) {
        acc[category] = 0;
      }
      acc[category] += amount;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(categoryTotals).map(([category, amount]) => ({
      category,
      amount,
      fill: chartConfig[category as keyof typeof chartConfig]?.color || 'hsl(var(--chart-1))',
    }));
  }, [transactions]);


  const totalAmount = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, [chartData]);
  
  const currentMonthLabel = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Spending by Category</CardTitle>
        <CardDescription>{currentMonthLabel}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {isLoading ? <div className="flex justify-center items-center h-[300px]"><Skeleton className="h-full w-full" /></div> : 
        chartData.length > 0 ? (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[300px]"
          >
            <PieChart>
              <ChartTooltipContent nameKey="category" hideLabel />
              <Pie
                data={chartData}
                dataKey="amount"
                nameKey="category"
                innerRadius={60}
                strokeWidth={5}
              >
                 {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <ChartLegend
                content={<ChartLegendContent nameKey="category" />}
                className="-translate-y-2 flex-wrap gap-2 [&>*]:basis-1/4 [&>*]:justify-center"
              />
            </PieChart>
          </ChartContainer>
        ) : (
          <div className="flex flex-col items-center justify-center h-[300px] gap-2">
            <DatabaseZap className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground">Nothing found in the database.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

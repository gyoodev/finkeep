'use client';
import React, { useMemo, useState, useEffect } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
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
} from '@/components/ui/chart';
import { useLiveCollection, useUser, useMemoFirebase, useFirestore } from '@/firebase';
import type { Transaction } from '@/lib/types';
import { collection, query, where, orderBy } from 'firebase/firestore';
import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';

const chartConfig = {
  income: {
    label: 'Income',
    color: 'hsl(var(--chart-1))',
  },
  expense: {
    label: 'Expense',
    color: 'hsl(var(--chart-2))',
  },
};

export function CashFlowChart() {
  const { user } = useUser();
  const firestore = useFirestore();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const sixMonthsAgo = useMemo(() => {
    if (!isClient) return null;
    return subMonths(new Date(), 5);
  }, [isClient]);

  const transactionsQuery = useMemoFirebase(() => {
    if (!user || !firestore || !sixMonthsAgo) return null;
    return query(
      collection(firestore, "users", user.uid, "transactions"),
      where("date", ">=", startOfMonth(sixMonthsAgo).toISOString()),
      orderBy("date", "asc")
    );
  }, [firestore, user, sixMonthsAgo]);

  const { data: transactions, isLoading } = useLiveCollection<Transaction>(transactionsQuery);

  const chartData = useMemo(() => {
    if (!isClient || !sixMonthsAgo) return [];
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      return {
        month: format(d, 'MMMM'),
        monthShort: format(d, 'MMM'),
        year: d.getFullYear(),
        income: 0,
        expense: 0,
      };
    });

    if (transactions) {
      transactions.forEach(t => {
        const transactionDate = new Date(t.date);
        const monthName = format(transactionDate, 'MMMM');
        const monthData = months.find(m => m.month === monthName && m.year === transactionDate.getFullYear());
        
        if (monthData) {
          if (t.type === 'Income') {
            monthData.income += t.amount;
          } else {
            monthData.expense += t.amount;
          }
        }
      });
    }

    return months.map(m => ({month: m.monthShort, income: m.income, expense: m.expense}));
  }, [transactions, isClient, sixMonthsAgo]);
  
  const dateRange = isClient && sixMonthsAgo ? `${format(sixMonthsAgo, 'MMMM')} - ${format(new Date(), 'MMMM yyyy')}` : '...';

  const showLoadingState = isLoading || !isClient;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash Flow</CardTitle>
        <CardDescription>{dateRange}</CardDescription>
      </CardHeader>
      <CardContent>
        {showLoadingState ? (
            <div className="h-[300px] w-full">
                <Skeleton className="h-full w-full" />
            </div>
        ) : 
        <ChartContainer config={chartConfig}>
          <BarChart accessibilityLayer data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <YAxis />
            <Tooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="income"
              fill="var(--color-income)"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="expense"
              fill="var(--color-expense)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
        }
      </CardContent>
    </Card>
  );
}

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
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';

const chartData = [
  { category: 'Food', amount: 230, fill: 'var(--color-food)' },
  { category: 'Transport', amount: 45, fill: 'var(--color-transport)' },
  { category: 'Housing', amount: 1200, fill: 'var(--color-housing)' },
  { category: 'Entertainment', amount: 46, fill: 'var(--color-entertainment)' },
  { category: 'Shopping', amount: 25, fill: 'var(--color-shopping)' },
];

const chartConfig = {
  amount: {
    label: 'Amount (USD)',
  },
  food: {
    label: 'Food',
    color: 'hsl(var(--chart-1))',
  },
  transport: {
    label: 'Transport',
    color: 'hsl(var(--chart-2))',
  },
  housing: {
    label: 'Housing',
    color: 'hsl(var(--chart-3))',
  },
  entertainment: {
    label: 'Entertainment',
    color: 'hsl(var(--chart-4))',
  },
  shopping: {
    label: 'Shopping',
    color: 'hsl(var(--chart-5))',
  },
};

export function SpendingByCategoryChart() {
  const totalAmount = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, []);

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Spending by Category</CardTitle>
        <CardDescription>July 2024</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square max-h-[300px]"
        >
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent nameKey="category" hideLabel />} />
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
      </CardContent>
    </Card>
  );
}

'use client';
import { columns } from './components/columns';
import { DataTable } from './components/data-table';
import { useData } from '@/context/data-context';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { dateKey } from '@/lib/finance';
import { useWorkspace } from '../workspace';
import { Activity } from '../entry';
import { Button } from '@/components/ui/button';
import { Files } from '../files';
import type { Transaction } from '@/lib/types';

export default function TransactionsPage() {
  const { userData, isLoading } = useData();

  const params = useSearchParams();
  const { edit, month, f } = useWorkspace();
  const [q, setQ] = useState(params.get('category') || '');
  const [period, limit] = useState(params.has('category'));
  const [count, more] = useState(20);
  const transactions = useMemo(
    () =>
      userData.transactions
        .filter(
          (t) =>
            (!period || dateKey(t.date).startsWith(month)) &&
            (q && q === params.get('category')
              ? t.category === q && t.type === 'Expense' && dateKey(t.date) <= f.today
              : `${t.description} ${t.category} ${t.type}`.toLowerCase().includes(q.toLowerCase())),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [q, period, month, userData.transactions, params, f.today],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground">View and manage your income and expenses.</p>
      </div>
      <div className="flex flex-wrap gap-3 items-center">
        <input
          className="field max-w-xs"
          type="search"
          placeholder="Search descriptions or categories"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label>
          <input type="checkbox" checked={period} onChange={() => limit(!period)} /> {month}
        </label>
        <Button onClick={() => edit({})}>+ Add transaction</Button>
      </div>
      <Files rows={transactions} />
      <div className="panel">
        <Activity rows={transactions.slice(0, count)} />
        {count < transactions.length && (
          <Button variant="outline" onClick={() => more(count + 20)}>
            Show more
          </Button>
        )}
      </div>
      <details className="hidden md:block">
        <summary>Table view</summary>
        <DataTable columns={columns} data={transactions} isLoading={isLoading} />
      </details>
    </div>
  );
}

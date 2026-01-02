'use client';
import { columns } from "./components/columns"
import { DataTable } from "./components/data-table"
import { useData } from "@/context/data-context";
import { useMemo } from "react";
import type { Transaction } from "@/lib/types";

export default function TransactionsPage() {
  const { userData, isLoading } = useData();

  const transactions = useMemo(() => {
    if (!userData.transactions) return [];
    return userData.transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [userData.transactions]);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground">
          View and manage your income and expenses.
        </p>
      </div>
      <DataTable columns={columns} data={transactions ?? []} isLoading={isLoading} />
    </div>
  )
}

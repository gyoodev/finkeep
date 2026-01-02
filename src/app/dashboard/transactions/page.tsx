'use client';
import { columns } from "./components/columns"
import { DataTable } from "./components/data-table"
import { useLiveCollection, useUser, useMemoFirebase, useFirestore } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { Transaction } from "@/lib/types";

export default function TransactionsPage() {
  const { user } = useUser();
  const firestore = useFirestore();

  const transactionsQuery = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return query(
      collection(firestore, "users", user.uid, "transactions"),
      orderBy("date", "desc")
    );
  }, [firestore, user]);

  const { data: transactions, isLoading } = useLiveCollection<Transaction>(transactionsQuery);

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

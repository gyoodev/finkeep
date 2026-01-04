
'use client';
import { useFirestore, useMemoFirebase, useLiveCollection } from "@/firebase";
import { collectionGroup, query } from "firebase/firestore";
import type { Transaction } from "@/lib/types";
import { DataTable } from "./data-table";
import { columns } from "./columns";
import { useAdmin } from "@/hooks/use-admin";

export default function AdminTransactionsPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();

  const transactionsQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collectionGroup(firestore, "transactions"));
  }, [firestore, isAdmin]);

  const { data: transactions, isLoading } = useLiveCollection<Transaction>(transactionsQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">All Transactions</h1>
        <p className="text-muted-foreground">
          Browse all transactions from all users in the application.
        </p>
      </div>
      <DataTable columns={columns} data={transactions ?? []} isLoading={isLoading} />
    </div>
  )
}


'use client';
import { useFirestore, useMemoFirebase, useLiveCollection } from "@/firebase";
import { collectionGroup, query } from "firebase/firestore";
import type { Budget } from "@/lib/types";
import { DataTable } from "./data-table";
import { columns } from "./columns";

export default function AdminBudgetsPage() {
  const firestore = useFirestore();

  const budgetsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collectionGroup(firestore, "budgets"));
  }, [firestore]);

  const { data: budgets, isLoading } = useLiveCollection<Budget>(budgetsQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">All Budgets</h1>
        <p className="text-muted-foreground">
          Browse all budgets from all users in the application.
        </p>
      </div>
      <DataTable columns={columns} data={budgets ?? []} isLoading={isLoading} />
    </div>
  )
}

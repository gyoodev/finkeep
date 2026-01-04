
'use client';
import { columns } from "./columns";
import { DataTable } from "./data-table";
import { useLiveCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { Plan } from "@/lib/types";
import { useAdmin } from "@/hooks/use-admin";

export default function AdminPlansPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();

  const plansQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collection(firestore, "plans"), orderBy("price", "asc"));
  }, [firestore, isAdmin]);

  const { data: plans, isLoading } = useLiveCollection<Plan>(plansQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Plans</h1>
        <p className="text-muted-foreground">
          View, create, and edit subscription plans for your application.
        </p>
      </div>
      <DataTable columns={columns} data={plans ?? []} isLoading={isLoading} />
    </div>
  )
}

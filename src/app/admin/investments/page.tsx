
'use client';
import { useFirestore, useMemoFirebase, useLiveCollection } from "@/firebase";
import { collectionGroup, query } from "firebase/firestore";
import type { Investment } from "@/lib/types";
import { DataTable } from "./data-table";
import { columns } from "./columns";
import { useAdmin } from "@/hooks/use-admin";

export default function AdminInvestmentsPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();

  const investmentsQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collectionGroup(firestore, "investments"));
  }, [firestore, isAdmin]);

  const { data: investments, isLoading } = useLiveCollection<Investment>(investmentsQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">All Investments</h1>
        <p className="text-muted-foreground">
          Browse all investments from all users in the application.
        </p>
      </div>
      <DataTable columns={columns} data={investments ?? []} isLoading={isLoading} />
    </div>
  )
}

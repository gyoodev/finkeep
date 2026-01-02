
'use client';
import { columns } from "./columns"
import { DataTable } from "./data-table"
import { useCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, query } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";

export default function AdminUsersPage() {
  const firestore = useFirestore();

  const usersQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, "users"));
  }, [firestore]);

  // We are fetching UserProfile data, but useCollection will fetch documents
  // from the 'users' collection, which now directly contain profile data.
  const { data: users, isLoading } = useCollection<UserProfile>(usersQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground">
          View and manage all users in the application.
        </p>
      </div>
      <DataTable columns={columns} data={users ?? []} isLoading={isLoading} />
    </div>
  )
}

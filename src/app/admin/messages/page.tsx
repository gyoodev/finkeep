
'use client';
import { columns } from "./columns"
import { DataTable } from "./data-table"
import { useLiveCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { ContactMessage } from "@/lib/types";

export default function AdminMessagesPage() {
  const firestore = useFirestore();

  const messagesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, "contactMessages"), orderBy("createdAt", "desc"));
  }, [firestore]);

  const { data: messages, isLoading } = useLiveCollection<ContactMessage>(messagesQuery);

  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Contact Messages</h1>
        <p className="text-muted-foreground">
          View all messages submitted through the contact form.
        </p>
      </div>
      <DataTable columns={columns} data={messages ?? []} isLoading={isLoading} />
    </div>
  )
}

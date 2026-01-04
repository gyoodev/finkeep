
'use client';
import { columns } from "./columns"
import { DataTable } from "./data-table"
import { useLiveCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { ContactMessage } from "@/lib/types";
import { useAdmin } from "@/hooks/use-admin";

export default function AdminMessagesPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading: isAdminLoading } = useAdmin();

  const messagesQuery = useMemoFirebase(() => {
    // Only fetch messages if the user is an admin
    if (!firestore || !isAdmin) return null;
    return query(collection(firestore, "contactMessages"), orderBy("createdAt", "desc"));
  }, [firestore, isAdmin]);

  const { data: messages, isLoading: isMessagesLoading } = useLiveCollection<ContactMessage>(messagesQuery);

  const isLoading = isAdminLoading || isMessagesLoading;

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

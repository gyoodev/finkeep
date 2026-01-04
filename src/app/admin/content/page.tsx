'use client';

import { useLiveCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import { Skeleton } from '@/components/ui/skeleton';
import { ContentEditForm } from './content-edit-form';
import { useEffect } from 'react';
import { seedLegalContent } from '@/lib/seed-legal';


export default function AdminContentPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();

  const contentQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collection(firestore, 'legalContent'));
  }, [firestore, isAdmin]);

  const { data: legalContent, isLoading } = useLiveCollection<LegalContent>(contentQuery);

  useEffect(() => {
    // Only seed content if loading is complete, user is an admin, and no content exists.
    if (!isLoading && firestore && isAdmin && legalContent && legalContent.length === 0) {
      seedLegalContent(firestore);
    }
  }, [firestore, isAdmin, isLoading, legalContent]);
  
  if (isLoading) {
    return (
        <div className="space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
              <p className="text-muted-foreground">
                Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
              </p>
            </div>
            <div className="space-y-4">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
        <p className="text-muted-foreground">
          Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
        </p>
      </div>

      <div className="space-y-6">
        {legalContent?.sort((a, b) => a.id.localeCompare(b.id)).map((item) => (
            <ContentEditForm key={item.id} contentItem={item} />
        ))}
      </div>
    </div>
  );
}

'use client';

import { useLiveCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import { Skeleton } from '@/components/ui/skeleton';
import { ContentEditForm } from './content-edit-form';

const LEGAL_DOC_IDS = ['faq', 'terms', 'privacy'];

export default function AdminContentPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();

  const contentQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collection(firestore, 'legalContent'));
  }, [firestore, isAdmin]);

  const { data: legalContent, isLoading } = useLiveCollection<LegalContent>(contentQuery);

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
  
  const contentMap = new Map(legalContent?.map(item => [item.id, item]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
        <p className="text-muted-foreground">
          Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
        </p>
      </div>

      <div className="space-y-6">
        {LEGAL_DOC_IDS.map((id) => {
            const contentItem = contentMap.get(id) || { id, title: '', content: '' };
            return <ContentEditForm key={id} contentItem={contentItem} />
        })}
      </div>
    </div>
  );
}

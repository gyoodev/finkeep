'use client';

import { DataProvider } from '@/context/';
import { useFirebase } from '@/firebase';
import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminLayoutContent } from './admin-layout-content';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useFirebase();
  const router = useRouter();

  useEffect(() => {
    if (!isUserLoading && !user) router.replace('/login');
  }, [isUserLoading, user, router]);

  if (isUserLoading || !user)
    return <div className="m-8 h-48 rounded-2xl animate-pulse bg-muted" />;
  return (
    <Suspense>
      <DataProvider key={user.uid} profileOnly>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </DataProvider>
    </Suspense>
  );
}

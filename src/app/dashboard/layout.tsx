'use client';

import { AssetPriceProvider, DataProvider } from '@/context';
import { DashboardLayoutContent } from './dashboard-layout-content';
import { useUser } from '@/firebase';
import { Workspace } from './workspace';
import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isUserLoading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isUserLoading && !user) router.replace('/login');
  }, [isUserLoading, user, router]);

  if (isUserLoading || !user)
    return <div className="m-8 h-48 rounded-2xl animate-pulse bg-muted" />;
  return (
    <AssetPriceProvider key={user.uid}>
      <DataProvider>
        <Suspense><Workspace><DashboardLayoutContent>{children}</DashboardLayoutContent></Workspace></Suspense>
      </DataProvider>
    </AssetPriceProvider>
  );
}

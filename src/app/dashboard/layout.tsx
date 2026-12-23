'use client';

import { AssetPriceProvider, DataProvider } from '@/context';
import { DashboardLayoutContent } from './dashboard-layout-content';
import { useUser } from '@/firebase';
import { Workspace } from './workspace';
import Link from 'next/link';
import { Suspense } from 'react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {user,isUserLoading}=useUser();
  if(isUserLoading) return <div className="m-8 h-48 rounded-2xl animate-pulse bg-muted"/>;
  if(!user) return <main className="panel m-12"><Link href="/login">Sign in to open FinKeep →</Link></main>;
  return (
    <AssetPriceProvider key={user.uid}>
      <DataProvider>
        <Suspense><Workspace><DashboardLayoutContent>{children}</DashboardLayoutContent></Workspace></Suspense>
      </DataProvider>
    </AssetPriceProvider>
  );
}

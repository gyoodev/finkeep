'use client';
import { DataProvider } from '@/context/';
import { useFirebase } from '@/firebase';
import { Suspense } from 'react';
import Link from 'next/link';
import { AdminLayoutContent } from './admin-layout-content';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useFirebase();
  if (isUserLoading) return <div className="panel m-6">Checking session…</div>;
  if (!user)
    return (
      <div className="panel m-6">
        <Link href="/login">Sign in to open administration →</Link>
      </div>
    );
  return (
    <Suspense>
      <DataProvider key={user.uid} profileOnly>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </DataProvider>
    </Suspense>
  );
}

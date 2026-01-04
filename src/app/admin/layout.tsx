'use client';
import { AssetPriceProvider, DataProvider } from '@/context/';
import { AdminLayoutContent } from './admin-layout-content';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AssetPriceProvider>
      <DataProvider>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </DataProvider>
    </AssetPriceProvider>
  );
}

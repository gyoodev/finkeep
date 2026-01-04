'use client';

import { AssetPriceProvider, DataProvider } from '@/context';
import { DashboardLayoutContent } from './dashboard-layout-content';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AssetPriceProvider>
      <DataProvider>
        <DashboardLayoutContent>{children}</DashboardLayoutContent>
      </DataProvider>
    </AssetPriceProvider>
  );
}

import type { Metadata } from 'next';
import { PublicShell } from '@/components/public-shell';
import { Plans } from '@/components/plans';
import { publicMetadata } from '@/lib/seo';
import { getServerAppSettings } from '@/lib/app-settings-server';

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata('/pricing', await getServerAppSettings());
}

export default function Pricing() {
  return (
    <PublicShell>
      <Plans />
    </PublicShell>
  );
}

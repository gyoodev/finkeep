'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { PowerOff } from 'lucide-react';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled, type AppToolKey } from '@/lib/app-settings';

export function ToolGate({
  tool,
  children,
}: {
  tool: AppToolKey | null;
  children: ReactNode;
}) {
  const { settings } = useAppSettings();
  if (!tool || isToolEnabled(settings, tool)) return <>{children}</>;
  return (
    <section className="panel mx-auto mt-10 max-w-xl space-y-4 text-center">
      <span className="metric-icon mx-auto bg-muted text-muted-foreground">
        <PowerOff size={20} />
      </span>
      <div>
        <h1>Tool unavailable</h1>
        <p className="hint mt-2">
          This tool is turned off by the administrator. Turn it back on in Admin → Settings.
        </p>
      </div>
      <Link href="/dashboard" className="inline-flex text-sm font-semibold text-primary hover:underline">
        Back to dashboard →
      </Link>
    </section>
  );
}

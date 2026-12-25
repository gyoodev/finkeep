'use client';

import { useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { authenticatedFetch } from '@/lib/api';

type RefreshFailure = { symbol?: string; reason?: string };
type RefreshResponse = {
  ok?: boolean;
  updated?: number;
  total?: number;
  failed?: RefreshFailure[];
  error?: string;
};

function describeFailures(failed: RefreshFailure[]) {
  const sample = failed
    .slice(0, 3)
    .map((item) => `${item.symbol || 'Unknown'} (${item.reason || 'no quote'})`)
    .join(', ');
  return failed.length > 3 ? `${sample} and ${failed.length - 3} more` : sample;
}

export function AssetPriceRefresh() {
  const [busy, setBusy] = useState(false);

  async function refresh() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await authenticatedFetch('/api/admin/assets/refresh', { method: 'POST' });
      const data = (await response.json().catch(() => null)) as RefreshResponse | null;
      if (!response.ok || data?.ok === false)
        throw new Error(data?.error || `Refresh failed (${response.status}).`);

      const updated = typeof data?.updated === 'number' ? data.updated : 0;
      const total = typeof data?.total === 'number' ? data.total : updated;
      const failed = Array.isArray(data?.failed) ? data!.failed! : [];

      if (!total) {
        toast({
          title: 'No assets to refresh',
          description: 'Add an asset before refreshing live reference prices.',
        });
        return;
      }
      if (!updated) {
        toast({
          title: 'No asset prices updated',
          description: failed.length
            ? describeFailures(failed)
            : 'The price provider did not return any quotes.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: `Updated ${updated} of ${total} asset prices`,
        description: failed.length
          ? `${failed.length} could not be quoted: ${describeFailures(failed)}`
          : 'Live reference prices are saved and visible in dashboards.',
      });
    } catch (error) {
      toast({
        title: 'Could not refresh asset prices',
        description:
          error instanceof Error && error.message
            ? error.message
            : 'Check your connection and try again.',
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" disabled={busy} onClick={() => void refresh()}>
      {busy ? (
        <Loader2 size={15} className="mr-2 animate-spin" />
      ) : (
        <RefreshCw size={15} className="mr-2" />
      )}
      {busy ? 'Refreshing…' : 'Refresh live prices'}
    </Button>
  );
}

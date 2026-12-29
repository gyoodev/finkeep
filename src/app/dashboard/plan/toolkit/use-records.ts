import { useCallback, useEffect, useRef, useState } from 'react';
import { authenticatedFetch } from '@/lib/api';
import { useWorkspace } from '../../workspace';

export function useRecords<T>(list: object) {
  const { uid } = useWorkspace();
  const [rows, setRows] = useState<T[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const body = JSON.stringify(list);
  const send = useCallback(
    async (payload: string) => {
      const response = await authenticatedFetch(
        '/api/ultra',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          signal: AbortSignal.timeout(30000),
        },
        { uid, refresh: false },
      );
      if (!response.ok)
        throw new Error(
          (await response.json().catch(() => null))?.error || 'Request failed. Please refresh.',
        );
      return response;
    },
    [uid],
  );
  const run = useCallback(
    async (command?: object, download = false) => {
      if (pending.current) return false;
      pending.current = true;
      setBusy(true);
      setError('');
      try {
        if (command) {
          const response = await send(JSON.stringify(command));
          if (download) {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(await response.blob());
            a.download =
              response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || 'document';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            return true;
          }
        }
        setRows(await (await send(body)).json());
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Request failed.');
        return false;
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [body, send],
  );
  useEffect(() => {
    void run();
  }, [run]);
  return { rows, busy, error, run };
}

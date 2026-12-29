'use client';
import { createContext, useContext, useMemo, useState, useEffect, type ReactNode } from 'react';
import { collection, doc, writeBatch, increment } from 'firebase/firestore';
import { useData } from '@/context/data-context';
import { useFirebase, useLiveDoc, useMemoFirebase } from '@/firebase';
import { analyze, day, type Item } from '@/lib/finance';
import type { Transaction } from '@/lib/types';
import { toast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import {
  planAtLeast,
  planHas,
  resolveSubscriptionPlan,
  type PlanFeature,
  type PlanTier,
} from '@/lib/plans';

type RecordData = Item | Transaction;
function useStore() {
  const { userData: data } = useData();
  const { firestore, user } = useFirebase();
  const uid = user!.uid;
  const subscription = useLiveDoc<{
    plan?: PlanTier;
    tier?: string;
    pro?: boolean;
    ultra?: boolean;
    status?: string;
    expiresAt?: string;
    startedAt?: string;
    periodMonths?: number;
    interval?: string;
  }>(useMemoFirebase(() => doc(firestore, 'subscriptions', uid), [firestore, uid]));
  const plan: PlanTier =
    data.userProfile?.role === 'admin' ? 'ultra' : resolveSubscriptionPlan(subscription.data);
  const pro = plan === 'pro';
  const plus = planAtLeast(plan, 'pro');
  const can = (feature: PlanFeature) => planHas(plan, feature);
  const [now, setNow] = useState(() => new Date());
  const expiry = Date.parse(subscription.data?.expiresAt ?? '');
  useEffect(() => {
    // The regular minute tick handles distant expiry dates. Relock open tools at expiry.
    const remaining = expiry - Date.now();
    if (!(remaining > 0 && remaining <= 61_000)) return;
    const timer = window.setTimeout(() => setNow(new Date()), remaining);
    return () => window.clearTimeout(timer);
  }, [expiry, now]);
  const [month, setMonth] = useState(() => day(now).slice(0, 7));
  const [hidden, hide] = useState(false);
  const [draft, edit] = useState<Partial<Transaction> | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  const f = useMemo(
    () => analyze(data.items, data.transactions, data.investments, data.budgets, month, now),
    [data, month, now],
  );
  const currency = data.userProfile?.currency || 'USD';
  const money = (n: number, unit = currency) =>
    hidden ? '••••' : new Intl.NumberFormat(undefined, { style: 'currency', currency: unit }).format(n);
  function write(rows: RecordData[], remove = false, restoring = false) {
    const batch = writeBatch(firestore);
    const adjustments = new Map<string, number>();
    function adjust(t: Transaction | undefined, sign: number) {
      if (t?.type !== 'Expense') return;
      const b = data.budgets.find((b) => b.category === t.category && !b.isCompleted);
      if (b) adjustments.set(b.id, (adjustments.get(b.id) || 0) + sign * t.amount);
    }
    for (const row of rows) {
      const planner = 'kind' in row;
      const ref = collection(firestore, 'users', uid, planner ? 'planner' : 'transactions');
      const { id, ...fields } = row;
      const target = id ? doc(ref, id) : doc(ref);
      if (!planner) {
        if (id && !restoring)
          adjust(
            data.transactions.find((t) => t.id === id),
            -1,
          );
        if (!remove) adjust(row, 1);
      }
      if (remove) batch.delete(target);
      else batch.set(target, { ...fields, userId: uid });
    }
    for (const [id, value] of adjustments)
      if (value) batch.update(doc(firestore, 'users', uid, 'budgets', id), { spent: increment(value) });
    const commit = batch.commit();
    if (offline) toast({ title: 'Queued offline', description: 'Keep this tab open until you reconnect.' });
    commit
      .then(() => {
        if (Capacitor.isNativePlatform()) void Haptics.notification({ type: NotificationType.Success });
        else navigator.vibrate?.(20);
        toast({
          title: remove ? 'Removed' : 'Saved',
          action: remove ? (
            <ToastAction altText="Restore" onClick={() => write(rows, false, true)}>
              Undo
            </ToastAction>
          ) : undefined,
        });
      })
      .catch(() =>
        toast({ variant: 'destructive', title: 'Changes could not be saved. Check access and retry.' }),
      );
  }
  return {
    data,
    f,
    uid,
    month,
    setMonth,
    hidden,
    hide,
    money,
    currency,
    draft,
    edit,
    write,
    offline,
    pro,
    plus,
    plan,
    can,
    subscription,
  };
}
const Context = createContext<ReturnType<typeof useStore> | null>(null);
export const useWorkspace = () => useContext(Context)!;
export function Workspace({ children }: { children: ReactNode }) {
  const store = useStore();
  const { isLoading } = useData();
  if (isLoading)
    return (
      <div className="p-6 grid gap-5 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-52" />
        ))}
      </div>
    );
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

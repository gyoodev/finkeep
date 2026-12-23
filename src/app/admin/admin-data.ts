'use client';
import { useEffect, useState } from 'react';
import {
  collection,
  collectionGroup,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type DocumentReference,
  type DocumentData,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import { toast } from '@/hooks/use-toast';
import { where, documentId } from 'firebase/firestore';
export { money, when, timestamp } from '@/lib/admin-format';

export const sources = {
  users: 'Users',
  contactMessages: 'Inbox',
  transactions: 'Transactions',
  investments: 'Investments',
  budgets: 'Budgets',
  subscriptions: 'Subscriptions',
  payments: 'Payments',
  assets: 'Asset prices',
  plans: 'Plans',
  sessions: 'Sessions',
  adminEvents: 'Activity log',
};
export type Source = keyof typeof sources;
export type Entry = { id: string; ref: DocumentReference; fields: DocumentData; owner: string };
export const financial = (s: Source) => ['transactions', 'investments', 'budgets'].includes(s);
export const base = (db: Firestore, s: Source, owner = '') =>
  financial(s) ? (owner ? collection(db, 'users', owner, s) : collectionGroup(db, s)) : collection(db, s);
const ordered: Partial<Record<Source, string>> = {
  contactMessages: 'createdAt',
  adminEvents: 'createdAt',
  payments: 'created',
  subscriptions: 'created',
  sessions: 'lastSeenAt',
  plans: 'price',
};
export function useRecords(source: Source, count = 100, owner = '', lookup = '') {
  const { firestore } = useFirebase();
  const [items, set] = useState<Entry[]>([]);
  const [loading, wait] = useState(true);
  const [error, fail] = useState(false);
  const [more, hasMore] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    wait(true);
    fail(false);
    const constraints: QueryConstraint[] = [];
    if (source === 'users' && lookup)
      constraints.push(where(lookup.includes('@') ? 'email' : documentId(), '==', lookup));
    const key = ordered[source];
    if (key) constraints.push(orderBy(key, source === 'plans' ? 'asc' : 'desc'));
    constraints.push(limit(count + 1));
    return onSnapshot(
      query(base(firestore, source, owner), ...constraints),
      (snap) => {
        hasMore(snap.size > count);
        set(
          snap.docs
            .slice(0, count)
            .filter((d) => !financial(source) || /^users\/[^/]+\/[^/]+\/[^/]+$/.test(d.ref.path))
            .map((d) => ({ id: d.id, ref: d.ref, fields: d.data(), owner: d.ref.parent.parent?.id || '' })),
        );
        wait(false);
      },
      () => {
        fail(true);
        wait(false);
        set([]);
      },
    );
  }, [firestore, source, count, owner, lookup, version]);
  return { items, loading, error, more, retry: () => refresh((n) => n + 1) };
}
export type Change = { ref: DocumentReference; op: 'set' | 'update' | 'delete'; fields?: DocumentData };
export function useAdminWrite() {
  const { firestore, user } = useFirebase();
  return async (action: string, changes: Change[]) => {
    if (!user || !changes.length || changes.length > 200) throw Error('Invalid change set');
    const batch = writeBatch(firestore);
    for (const { ref, op, fields } of changes) {
      if (op === 'delete') batch.delete(ref);
      else if (op === 'update') batch.update(ref, fields!);
      else batch.set(ref, fields!, { merge: true });
      batch.set(doc(collection(firestore, 'adminEvents')), {
        actor: user.uid,
        action,
        target: ref.path,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  };
}
export const failure = () =>
  toast({
    title: 'No changes saved',
    description: 'Check access, connection and Firestore rules, then retry.',
    variant: 'destructive',
  });

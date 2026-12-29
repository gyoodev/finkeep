'use client';

import { useEffect, useState } from 'react';
import { collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { ChevronDown, UserRound } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFirestore } from '@/firebase';
import type { Entry, Source } from './admin-data';

export type BillingProfile = { uid: string; name: string; email: string };

function customerId(source: Source, item: Entry) {
  // Subscription customer is a PayPal payer ID. Payment customer is the FinKeep UID.
  const id = source === 'subscriptions' ? item.id : source === 'payments' ? item.fields.uid || item.fields.customer : '';
  return typeof id === 'string' && !id.includes('/') && id !== '.' && id !== '..' ? id : '';
}

export function useBillingProfiles(source: Source, items: Entry[]) {
  const db = useFirestore();
  const [profiles, setProfiles] = useState(new Map<string, BillingProfile>());
  useEffect(() => {
    if (source !== 'subscriptions' && source !== 'payments') return;
    const ids = [...new Set(items.map(item => customerId(source, item)))].filter(id => id && !profiles.has(id));
    if (!ids.length) return;
    let active = true;
    const batches = [];
    for (let i = 0; i < ids.length; i += 30) {
      const batch = ids.slice(i, i + 30);
      batches.push(getDocs(query(collection(db, 'users'), where(documentId(), 'in', batch)))
        .then(snapshot => snapshot.docs.map(doc => {
          const user = doc.data();
          const name = [user.username, user.name, user.displayName].find(v => typeof v === 'string' && v.trim());
          return { uid: doc.id, name: name?.trim() || 'Unnamed user', email: typeof user.email === 'string' ? user.email : '' };
        })).catch(() => []));
    }
    Promise.all(batches).then(results => {
      if (!active) return;
      const next = new Map(profiles);
      for (const uid of ids) next.set(uid, { uid, name: 'Profile unavailable', email: '' });
      for (const user of results.flat()) next.set(user.uid, user);
      setProfiles(next);
    });
    return () => { active = false; };
  }, [db, source, items, profiles]);

  return (item: Entry): BillingProfile | undefined => {
    const uid = customerId(source, item);
    if (!uid) return undefined;
    return profiles.get(uid) ?? { uid, name: 'Loading profile…', email: '' };
  };
}

export function BillingUser({ user }: { user: BillingProfile }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="relative inline-flex max-w-full items-center gap-1 text-primary font-semibold hover:underline underline-offset-4 focus-visible:ring-2 rounded">
          <span className="truncate">{user.name}</span>
          <ChevronDown size={14} className="shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} aria-label="Customer information" className="max-w-[calc(100vw-24px)] rounded-xl">
        <div className="flex items-center gap-2 font-semibold break-words">
          <UserRound size={17} className="text-primary shrink-0" />
          <span className="min-w-0">{user.name}</span>
        </div>
        <dl className="mt-3 border-t pt-3 text-sm">
          <dt className="text-xs text-muted-foreground">Email</dt>
          <dd className="select-all break-all">{user.email || 'Unavailable'}</dd>
          <dt className="mt-3 text-xs text-muted-foreground">UID</dt>
          <dd className="select-all break-all font-mono text-xs">{user.uid}</dd>
        </dl>
      </PopoverContent>
    </Popover>
  );
}

'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, where, Timestamp } from 'firebase/firestore';
import { ArrowUpRight, Users, Activity, Layers, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { adminGroups } from '@/components/main-nav';
import { useAppSettings } from '@/components/app-settings-provider';
import { base, useRecords, when } from './admin-data';

const cards = [
  { label: 'Registered users', href: 'users', icon: Users },
  { label: 'Recent activity', href: 'sessions', icon: Activity },
  { label: 'Active paid plans', href: 'subscriptions', icon: Layers },
  { label: 'Inbox messages', href: 'messages', icon: Mail },
];
function Recent({ events = false }: { events?: boolean }) {
  const { items, error, loading, retry } = useRecords(events ? 'adminEvents' : 'contactMessages', 5);
  const path = events ? '/admin/history' : '/admin/messages';
  return (
    <section className="panel">
      <div className="line">
        <h2>{events ? 'Admin activity' : 'Latest messages'}</h2>
        <Link href={path} className="text-sm text-primary font-medium">
          View all →
        </Link>
      </div>
      {loading ? (
        <Skeleton className="h-32" />
      ) : error ? (
        <Button variant="outline" onClick={retry}>
          Unavailable · Retry
        </Button>
      ) : items.length ? (
        <div className="divide-y">
          {items.map(({ fields: d, id }) => (
            <Link
              href={`${path}?q=${encodeURIComponent(id)}`}
              key={id}
              className="flex gap-3 py-3 items-center hover:text-primary"
            >
              <span className="rounded-full bg-accent text-primary p-2">
                {events ? <ShieldCheck size={16} /> : <Mail size={16} />}
              </span>
              <span className="flex-1 min-w-0">
                <b className="text-sm block truncate">{String(events ? d.action : d.name)}</b>
                <span className="block truncate text-xs text-muted-foreground">{when(d.createdAt)}</span>
              </span>
              {!events && (
                <span className="text-xs rounded-full bg-muted px-2 py-1">{String(d.status || 'New')}</span>
              )}
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      ) : (
        <p className="hint">{events ? 'Saved changes will appear here.' : 'No messages yet.'}</p>
      )}
    </section>
  );
}
export default function AdminPage() {
  const db = useFirestore();
  const { settings } = useAppSettings();
  const [refresh, request] = useState(0);
  const [days, range] = useState(1);
  const [snapshot, save] = useState<{ at: Date; values: Record<string, number | null> }>();
  useEffect(() => {
    let active = true;
    const at = new Date();
    const queries = {
      users: base(db, 'users'),
      sessions: query(
        collection(db, 'sessions'),
        where('lastSeenAt', '>=', Timestamp.fromMillis(+at - 86400000 * days)),
      ),
      subscriptions: query(collection(db, 'subscriptions'), where('pro', '==', true)),
      messages: base(db, 'contactMessages'),
      transactions: base(db, 'transactions'),
      budgets: base(db, 'budgets'),
      investments: base(db, 'investments'),
      assets: base(db, 'assets'),
      payments: base(db, 'payments'),
      plans: base(db, 'plans'),
    };
    Promise.all(
      Object.entries(queries).map(async ([k, q]) => {
        try {
          return [k, (await getCountFromServer(q)).data().count] as const;
        } catch {
          return [k, null] as const;
        }
      }),
    ).then((rows) => {
      if (active) save({ at, values: Object.fromEntries(rows) });
    });
    return () => {
      active = false;
    };
  }, [db, refresh, days]);
  const count = (key: string) =>
    !snapshot ? <Skeleton className="w-14 h-6" /> : (snapshot.values[key]?.toLocaleString() ?? '—');
  return (
    <div className="space-y-5">
      <div className="line">
        <div>
          <h1>Overview</h1>
          <p className="hint">
            {snapshot ? `Counts updated ${snapshot.at.toLocaleTimeString()}` : 'Fetching platform counts…'}
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!snapshot}
          onClick={() => {
            save(undefined);
            request((n) => n + 1);
          }}
        >
          <RefreshCw size={15} className="mr-2" />
          Refresh
        </Button>
      </div>
      {snapshot && Object.values(snapshot.values).includes(null) && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          Some counts are unavailable (—). Check your connection and deployed Firestore rules.
        </p>
      )}
      <div className="line flex-wrap">
        <h2>Platform activity</h2>
        <div className="period-switch" role="group" aria-label="Session activity window">
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => {
                if (n !== days) {
                  save(undefined);
                  range(n);
                }
              }}
            >
              {n === 1 ? '24 hours' : `${n} days`}
            </button>
          ))}
        </div>
      </div>
      <div className="metrics grid grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map(({ icon: Icon, label, href }, i) => (
          <Link
            key={href}
            href={`/admin/${href}`}
            className={`panel hover:shadow-md ${!i ? 'money-surface text-white border-transparent' : ''}`}
          >
            <div className="line">
              <span className="metric-icon">
                <Icon size={20} />
              </span>
              <ArrowUpRight size={16} />
            </div>
            <div>
              <div className="text-3xl font-semibold tracking-tight">{count(href)}</div>
              <p className={`text-sm mt-1 ${i ? 'text-muted-foreground' : 'text-emerald-100'}`}>
                {href === 'sessions' ? `Seen in ${days === 1 ? '24 hours' : days + ' days'}` : label}
              </p>
            </div>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Recent />
        <Recent events />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {['Finance', 'Billing'].map((group) => (
          <section className="panel" key={group}>
            <h2>{group}</h2>
            {adminGroups[group].map((i) => (
              <Link className="line text-sm rounded-xl hover:bg-muted py-2" href={i.href} key={i.href}>
                <i.icon className="w-4 h-4 text-primary" />
                <span className="flex-1">{i.label}</span>
                {i.href === '/admin/subscriptions' ? 'Active plans' : null}
                <b>{count(i.href.split('/').pop()!)}</b>
                <ArrowUpRight size={14} />
              </Link>
            ))}
            {group === 'Billing' && (
              <p className="hint">
                Checkout is {settings.billingEnabled ? 'enabled in settings.' : 'disabled in settings.'}
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowUpDown, ChevronRight, Download, Search, SlidersHorizontal } from 'lucide-react';
import Papa from 'papaparse';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestore } from '@/firebase';
import { toast } from '@/hooks/use-toast';
import { PlanSheet } from './plans/plan-sheet';
import { SeedPlans } from './plans/seed-plans';
import { AssetPriceRefresh } from './assets/refresh-prices';
import { AssetEditor, Details } from './record-actions';
import { BillingUser, useBillingProfiles } from './billing-user';
import { normalizePlanTier, resolvePlanPricing } from '@/lib/plans';
import {
  failure,
  financial,
  money,
  sources,
  timestamp,
  useAdminWrite,
  useRecords,
  when,
  type Entry,
  type Source,
} from './admin-data';

const descriptions: Record<Source, string> = {
  users: 'Review profiles, manage roles and open individual account records.',
  contactMessages: 'Triage requests, reply by email and close completed conversations.',
  transactions: 'Review posted and scheduled entries in each account’s base currency.',
  budgets: 'Review category limits. Open a budget to inspect its recorded spending.',
  investments: 'Review holdings at purchase cost in each account’s base currency.',
  subscriptions: 'Plan access periods for Free, Pro and Ultra, with expiry and PayPal order details.',
  payments: 'Recorded one-time PayPal payments. Totals are grouped by currency.',
  assets: 'Maintain the reference prices shown in portfolios and watchlists.',
  plans: 'Manage public pricing cards, access periods, monthly and yearly prices, promotions and features. Checkout is charged separately by PayPal.',
  sessions: 'Last dashboard heartbeat per user. Activity is an estimate, updated every five minutes.',
  adminEvents: 'History of changes saved through this panel. Entries cannot be edited here.',
};
const headings: Record<Source, string[]> = {
  users: ['User', 'Role', 'Currency'],
  contactMessages: ['Sender', 'Status', 'Received'],
  transactions: ['Description', 'Type', 'Amount'],
  investments: ['Holding', 'Asset class', 'Cost'],
  budgets: ['Category', 'State', 'Allocated'],
  subscriptions: ['Username', 'Status', 'Access date'],
  payments: ['Username', 'Currency', 'Paid'],
  assets: ['Symbol', 'Asset class', 'Reference price'],
  plans: ['Plan', 'Period', 'Price'],
  sessions: ['User ID', 'Activity', 'Last seen'],
  adminEvents: ['Action', 'Collection', 'When'],
};

function describe(item: Entry, source: Source, currency: string) {
  const { id, fields: d, owner } = item;
  const data = (title: unknown, detail: unknown, tag: unknown, value: unknown, sort?: number) => ({
    title: String(title || '—'),
    detail: String(detail || ''),
    tag: String(tag || '—'),
    value: String(value ?? '—'),
    sort: sort ?? String(value ?? ''),
  });
  switch (source) {
    case 'users':
      return data(d.name, d.email, d.role, d.currency);
    case 'contactMessages':
      return data(d.name, d.email, d.status || 'New', when(d.createdAt), timestamp(d.createdAt));
    case 'transactions':
      return data(
        d.description,
        `${d.category} · ${String(d.date).slice(0, 10)} · ${owner}`,
        d.type,
        money(d.amount, currency),
        d.amount,
      );
    case 'budgets':
      return data(
        d.category,
        owner,
        d.isCompleted ? 'Completed' : 'Active',
        money(d.allocated, currency),
        d.allocated,
      );
    case 'investments':
      return data(
        d.symbol,
        `${d.quantity} units · ${owner}`,
        d.type,
        money(d.quantity * d.purchasePrice, currency),
        d.quantity * d.purchasePrice,
      );
    case 'subscriptions':
      return data(
        'Unknown user',
        `${d.plan || d.tier || (d.pro ? 'pro' : 'free')} · ${d.periodMonths === 12 ? '12 months' : d.periodMonths === 1 ? '1 month' : d.interval || 'access'}`,
        d.status,
        d.expiresAt ? `Expires ${when(d.expiresAt)}` : when(d.created),
        timestamp(d.expiresAt || d.created),
      );
    case 'payments':
      return data(
        'Unknown user',
        `${when(d.created)} · ${id}`,
        String(d.currency).toUpperCase(),
        money(d.amount, d.currency, true),
        d.amount,
      );
    case 'assets':
      return data(
        d.symbol,
        `${d.name} · ${d.updatedAt ? when(d.updatedAt) : 'Update time unknown'}`,
        d.type,
        Number(d.price).toLocaleString(undefined, { maximumFractionDigits: 8 }),
        d.price,
      );
    case 'plans': {
      const tier = normalizePlanTier(d.tier) ?? normalizePlanTier(d.name) ?? 'free';
      const pricing = resolvePlanPricing(d, tier);
      const period = tier === 'free' ? 'Free' : pricing.interval === 'year' ? 'Yearly' : 'Monthly';
      const detail = [
        tier === 'free'
          ? 'Free plan'
          : `${money(pricing.priceMonthly, 'USD')} / mo · ${money(pricing.priceYearly, 'USD')} / yr`,
        pricing.promoEnabled ? `Promo ${pricing.promoPercent}% off` : 'No promotion',
        d.description,
      ]
        .filter(Boolean)
        .join(' · ');
      return data(
        d.name,
        detail,
        period,
        money(pricing.finalPrice, 'USD'),
        pricing.listPrice,
      );
    }
    case 'sessions':
      return data(
        id,
        d.isAnonymous ? 'Anonymous' : 'Signed in',
        timestamp(d.lastSeenAt) > Date.now() - 900000 ? 'Last 15 min' : 'Earlier',
        when(d.lastSeenAt),
        timestamp(d.lastSeenAt),
      );
    case 'adminEvents':
      return data(
        d.action,
        `${d.target} · ${d.actor}`,
        String(d.target).split('/')[0],
        when(d.createdAt),
        timestamp(d.createdAt),
      );
  }
}

export function Records({ source }: { source: Source }) {
  const params = useSearchParams();
  const owner = params.get('owner') || '';
  if (owner.includes('/') || owner === '.' || owner === '..') return <p>Invalid user ID.</p>;
  const uid = params.get('uid') || '';
  if (uid.includes('/') || uid === '.' || uid === '..') return <p>Invalid user ID.</p>;
  return (
    <Browser
      key={source + params.toString()}
      source={source}
      initial={params.get('q') || uid}
      exact={uid}
      owner={financial(source) ? owner : ''}
    />
  );
}
function Browser({
  source,
  initial,
  owner,
  exact,
}: {
  source: Source;
  initial: string;
  owner: string;
  exact: string;
}) {
  const [count, load] = useState(100);
  const [lookup, match] = useState(exact);
  const { items, error, loading, more, retry } = useRecords(source, count, owner, lookup);
  const profileFor = useBillingProfiles(source, items);
  const [text, search] = useState(initial);
  const [tag, filter] = useState('');
  const [sort, order] = useState<'title' | 'sort' | ''>('');
  const [asc, direction] = useState(true);
  const [page, go] = useState(0);
  const [active, open] = useState('');
  const [checked, select] = useState<string[]>([]);
  const [saving, wait] = useState(false);
  const [currencies, setCurrencies] = useState<Record<string, string>>({});
  const db = useFirestore();
  const write = useAdminWrite();
  const inbox = source === 'contactMessages';
  useEffect(() => {
    if (!financial(source)) return;
    let live = true;
    const ids = [...new Set(items.map((i) => i.owner))].filter((id) => !Object.hasOwn(currencies, id));
    if (ids.length)
      Promise.all(
        ids.map(async (id) => {
          try {
            return [id, (await getDoc(doc(db, 'users', id))).data()?.currency || ''];
          } catch {
            return [id, ''];
          }
        }),
      ).then((values) => {
        if (live) setCurrencies((old) => ({ ...old, ...Object.fromEntries(values) }));
      });
    return () => {
      live = false;
    };
  }, [db, source, items, currencies]);
  const rows = items.map(item => {
    const user = profileFor(item);
    const row = describe(item, source, currencies[item.owner]);
    return { item, user, ...row, title: user?.name ?? row.title };
  });
  const list = rows.filter(
    (r) =>
      (!tag || tag === r.tag) &&
      [r.title, r.detail, r.tag, r.value, r.item.id, r.item.owner, r.item.fields.message, r.user?.uid, r.user?.email, r.item.fields.customer]
        .join(' ')
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  );
  if (sort)
    list.sort((a, b) => {
      const left = a[sort],
        right = b[sort];
      return (
        (asc ? 1 : -1) *
        (typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), undefined, { numeric: true }))
      );
    });
  const pages = Math.max(1, Math.ceil(list.length / 15));
  const current = Math.min(page, pages - 1);
  const visible = list.slice(current * 15, current * 15 + 15);
  const selected = list.filter((r) => checked.includes(r.item.ref.path));
  const detail = items.find((r) => r.ref.path === active);
  const [label, group, value] = headings[source];
  const all = visible.length > 0 && visible.every((r) => checked.includes(r.item.ref.path));
  const reset = () => {
    go(0);
    select([]);
  };
  function sortBy(field: 'sort' | 'title') {
    direction(field === sort ? !asc : true);
    order(field);
    go(0);
  }
  async function triage(status: string) {
    wait(true);
    try {
      await write(
        `Inbox: ${status}`,
        selected.map(({ item }) => ({ op: 'update', ref: item.ref, fields: { status } })),
      );
      toast({ title: `Updated ${selected.length} messages` });
      select([]);
    } catch {
      failure();
    } finally {
      wait(false);
    }
  }
  function download() {
    if (!confirm(`Download ${list.length} filtered records? Keep the file private.`)) return;
    const csv = Papa.unparse(
      list.map((r) => ({
        ID: r.item.id,
        ...(r.user ? { UID: r.user.uid } : {}),
        [label]: r.title,
        Details: r.detail,
        [group]: r.tag,
        [value]: r.value,
      })),
      { escapeFormulae: true },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `finkeep-${source}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const totals = new Map<string, number>();
  if (source === 'payments')
    for (const { item } of list) {
      const code = String(item.fields.currency).toUpperCase();
      totals.set(code, (totals.get(code) || 0) + item.fields.amount);
    }
  return (
    <div className="space-y-5">
      <div className="line flex-wrap">
        <div>
          <h1>{sources[source]}</h1>
          <p className="hint mt-1">{descriptions[source]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['subscriptions', 'payments', 'adminEvents', 'assets', 'plans'].includes(source) && (
            <Button variant="outline" disabled={!list.length} onClick={download}>
              <Download size={15} className="mr-2" />
              CSV
            </Button>
          )}
          {source === 'plans' && (
            <>
              <SeedPlans />
              <PlanSheet>
                <Button>+ New plan</Button>
              </PlanSheet>
            </>
          )}
          {source === 'assets' && (
            <>
              <AssetPriceRefresh />
              <AssetEditor />
            </>
          )}
        </div>
      </div>
      {owner && (
        <div className="line panel text-sm">
          User: {owner}
          <Link className="text-primary" href={`/admin/${source}`}>
            All users →
          </Link>
        </div>
      )}
      {!!totals.size && (
        <div className="flex gap-3 flex-wrap">
          {[...totals].map(([code, n]) => (
            <div key={code} className="panel">
              <div className="hint">Filtered invoices</div>
              <b className="text-xl">{money(n, code, true)}</b>
            </div>
          ))}
        </div>
      )}
      <section className="panel !p-0 overflow-hidden !space-y-0">
        <div className="flex items-center flex-wrap gap-3 p-4 border-b">
          <label className="relative min-w-40 basis-full sm:flex-1">
            <Search className="absolute left-3 top-3 text-muted-foreground" size={16} />
            <input
              aria-label="Search records"
              type="search"
              className="field !pl-10"
              placeholder={`Search ${sources[source].toLowerCase()} or ID`}
              value={text}
              onChange={(e) => {
                search(e.target.value);
                match('');
                reset();
              }}
            />
          </label>
          {source === 'users' && text.trim() && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const q = text.trim();
                if (!lookup && (q.includes('/') || q === '.' || q === '..'))
                  return toast({ title: 'Enter a valid user ID or email' });
                match(lookup ? '' : q);
                if (lookup) search('');
                filter('');
                reset();
              }}
            >
              {lookup ? 'All profiles' : 'Exact email / ID'}
            </Button>
          )}
          <label className="flex items-center gap-2 text-muted-foreground">
            <SlidersHorizontal size={16} />
            <select
              aria-label={group}
              className="field !w-auto text-foreground"
              value={tag}
              onChange={(e) => {
                filter(e.target.value);
                reset();
              }}
            >
              <option value="">{group}: All</option>
              {[...new Set([...rows.map((r) => r.tag), tag])]
                .filter(Boolean)
                .sort()
                .map((t) => (
                  <option key={t}>{t}</option>
                ))}
            </select>
          </label>
          <span className="text-xs text-muted-foreground">
            {list.length} of {items.length} loaded
          </span>
        </div>
        {inbox && !!selected.length && (
          <div className="bg-accent flex flex-wrap gap-2 items-center p-3 text-sm">
            {selected.length} selected
            {['New', 'In progress', 'Resolved'].map((s) => (
              <Button
                variant="outline"
                size="sm"
                key={s}
                disabled={saving || selected.length > 200}
                onClick={() => triage(s)}
              >
                {s}
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={() => select([])}>
              Clear
            </Button>
            {selected.length > 200 && 'Select up to 200 at once.'}
          </div>
        )}
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="h-14" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="p-6">
            Unable to read records. Check deployed permissions.{' '}
            <Button variant="outline" onClick={retry}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-3 bg-muted/50 border-b text-xs font-medium text-muted-foreground">
              {inbox && (
                <input
                  type="checkbox"
                  aria-label="Select this page"
                  checked={all}
                  onChange={() => {
                    const ids = visible.map((r) => r.item.ref.path);
                    select(
                      all ? checked.filter((p) => !ids.includes(p)) : [...new Set([...checked, ...ids])],
                    );
                  }}
                />
              )}
              <button className="flex gap-2 flex-1" onClick={() => sortBy('title')}>
                {label}
                <ArrowUpDown size={14} />
              </button>
              <span className="hidden sm:block w-32">{group}</span>
              <button className="flex justify-end gap-2 sm:w-48 mr-7" onClick={() => sortBy('sort')}>
                {value}
                <ArrowUpDown size={14} />
              </button>
            </div>
            {!visible.length && (
              <div className="p-10 text-center hint">
                {text || tag ? 'No matches in loaded records.' : 'No records yet.'}{' '}
                {(text || tag) && (
                  <button
                    className="text-primary"
                    onClick={() => {
                      search('');
                      filter('');
                      match('');
                      reset();
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
            {visible.map(({ item, title, detail, tag, value, user }) => {
              const Row = user ? 'div' : 'button';
              return (
              <div key={item.ref.path} className="relative flex items-center gap-3 px-4 border-b hover:bg-muted/40">
                {inbox && (
                  <input
                    type="checkbox"
                    aria-label={`Select ${title}`}
                    checked={checked.includes(item.ref.path)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...checked, item.ref.path]
                          : checked.filter((p) => p !== item.ref.path),
                      )
                    }
                  />
                )}
                {user && <button
                  onClick={() => open(item.ref.path)}
                  className="absolute inset-0 w-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  aria-label={`View ${title} details: ${detail}`}
                />}
                <Row onClick={user ? undefined : () => open(item.ref.path)} className="flex flex-1 items-center gap-3 min-w-0 text-left py-4 text-sm">
                  <div className="flex-1 min-w-0">
                    {user ? <BillingUser user={user} /> : <b className="block truncate">{title}</b>}
                    <span className="block truncate text-xs text-muted-foreground mt-1">{detail}</span>
                    <span className="sm:hidden text-primary text-xs">{tag}</span>
                  </div>
                  <span className="hidden sm:block w-32 truncate">
                    <span
                      className={`text-xs rounded-full font-medium px-2.5 py-1 ${['New', 'admin', 'active', 'Featured', 'Last 15 min', 'Income'].includes(tag) ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground'}`}
                    >
                      {tag}
                    </span>
                  </span>
                  <span className="text-right max-w-[42%] sm:w-48 text-xs sm:text-sm">{value}</span>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </Row>
              </div>
              );
            })}
            <div className="flex gap-2 p-4 flex-wrap items-center">
              <span className="hint mr-auto">
                Page {current + 1} of {pages}
              </span>
              {more && (
                <Button variant="outline" size="sm" onClick={() => load((n) => n + 100)}>
                  Load 100 more
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={!current} onClick={() => go(current - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={current >= pages - 1}
                onClick={() => go(current + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </section>
      {detail && (
        <Details item={detail} user={profileFor(detail)} source={source} currency={currencies[detail.owner]} close={() => open('')} />
      )}
    </div>
  );
}

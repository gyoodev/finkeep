'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, doc, getDocs, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogTrigger, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { day, dateKey, sum } from '@/lib/finance';
import type { Plan, Transaction } from '@/lib/types';
import { failure, money, sources, when, useAdminWrite, type Entry, type Source } from './admin-data';
import { PlanSheet } from './plans/plan-sheet';
import { paypalManagementUrl } from '@/lib/paypal';

export function AssetEditor({ item }: { item?: Entry }) {
  const { firestore, user } = useFirebase();
  const [open, show] = useState(false);
  const [busy, wait] = useState(false);
  const [error, setError] = useState('');
  const d = item?.fields;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        show(v);
        setError('');
      }}
    >
      <DialogTrigger asChild>
        <Button>{item ? 'Update price' : '+ New asset'}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{item ? 'Edit reference price' : 'Add reference asset'}</DialogTitle>
        <DialogDescription>
          Reference prices are shared across portfolios. Verify the unit and source before publishing.
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const { symbol, name, type, price } = Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >;
            const code = item ? d!.symbol : symbol.toUpperCase().trim();
            if (!code || !name.trim() || !Number.isFinite(+price) || +price <= 0)
              return setError('Enter a name, symbol and positive price.');
            wait(true);
            setError('');
            try {
              if (
                !item &&
                !(await getDocs(query(collection(firestore, 'assets'), where('symbol', '==', code)))).empty
              )
                return setError('This symbol already exists. Edit the existing asset.');
              const target = item?.ref || doc(firestore, 'assets', code);
              const saved = await runTransaction(firestore, async (tx) => {
                const current = await tx.get(target);
                if (item ? !current.exists() || current.data()?.price !== d?.price : current.exists())
                  return false;
                tx.set(
                  target,
                  { symbol: code, name: name.trim(), type, price: +price, updatedAt: serverTimestamp() },
                  { merge: true },
                );
                tx.set(doc(collection(firestore, 'adminEvents')), {
                  action: item ? 'Reference price updated' : 'Asset created',
                  target: target.path,
                  actor: user!.uid,
                  createdAt: serverTimestamp(),
                });
                return true;
              });
              if (!saved) return setError('The record changed. Reopen it and try again.');
              show(false);
              toast({ title: 'Asset published' });
            } catch {
              setError('Unable to publish. Check permissions and connection.');
            } finally {
              wait(false);
            }
          }}
        >
          <label className="entry">
            Symbol
            <input
              className="field uppercase"
              name="symbol"
              required
              readOnly={!!item}
              pattern="[a-zA-Z0-9][a-zA-Z0-9._:\-]{0,24}"
              defaultValue={d?.symbol}
              placeholder="AAPL"
            />
          </label>
          <label className="entry">
            Name
            <input className="field" name="name" required maxLength={100} defaultValue={d?.name} />
          </label>
          <label className="entry">
            Asset class
            <select className="field" name="type" defaultValue={d?.type}>
              <option>stock</option>
              <option>crypto</option>
              <option>metal</option>
            </select>
          </label>
          <label className="entry">
            Price per unit
            <input
              name="price"
              className="field"
              type="number"
              step="any"
              min="0.00000001"
              required
              defaultValue={d?.price}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button disabled={busy}>{busy ? 'Publishing…' : 'Publish'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Role({ item }: { item: Entry }) {
  const { user, firestore } = useFirebase();
  const [busy, wait] = useState(false);
  if (user!.uid === item.id) return <p className="hint">Your own role cannot be changed here.</p>;
  const next = item.fields.role === 'admin' ? 'user' : 'admin';
  return (
    <Button
      disabled={busy}
      variant="outline"
      onClick={async () => {
        if (
          !confirm(
            `${next === 'admin' ? 'Grant full administrator access, including private financial records, to' : 'Remove administrator access from'} ${item.fields.email} (${item.id})?`,
          )
          )
          return;
        wait(true);
        try {
          await runTransaction(firestore, async (tx) => {
            const actor = await tx.get(doc(firestore, 'users', user!.uid));
            const current = await tx.get(item.ref);
            if (
              actor.data()?.role !== 'admin' ||
              !current.exists() ||
              current.data()?.role !== item.fields.role
            )
              throw Error('Role changed');
            tx.update(item.ref, { role: next });
            tx.set(doc(collection(firestore, 'adminEvents')), {
              actor: user!.uid,
              action: `Role changed to ${next}`,
              target: item.ref.path,
              createdAt: serverTimestamp(),
            });
          });
          toast({ title: `Role changed to ${next}` });
        } catch {
          failure();
        } finally {
          wait(false);
        }
      }}
    >
      {next === 'admin' ? 'Grant admin access' : 'Remove admin access'}
    </Button>
  );
}

function Spending({ item, currency }: { item: Entry; currency: string }) {
  const { firestore } = useFirebase();
  const [result, set] = useState('Calculating…');
  useEffect(() => {
    let live = true;
    const today = day(new Date());
    getDocs(
      query(
        collection(firestore, 'users', item.owner, 'transactions'),
        where('category', '==', item.fields.category),
      ),
    )
      .then((snapshot) => {
        const expenses = snapshot.docs
          .map((d) => d.data() as Transaction)
          .filter(
            (t) =>
              t.type === 'Expense' &&
              dateKey(t.date).startsWith(today.slice(0, 7)) &&
              dateKey(t.date) <= today,
          );
        if (live)
          set(
            money(
              sum(expenses, (t) => t.amount),
              currency,
            ),
          );
      })
      .catch(() => {
        if (live) set('Unavailable');
      });
    return () => {
      live = false;
    };
  }, [firestore, item.owner, item.fields.category, currency]);
  return (
    <p className="line text-sm">
      Spent this month<b>{result}</b>
    </p>
  );
}

export function Details({
  source,
  item,
  currency,
  close,
}: {
  source: Source;
  item: Entry;
  currency: string;
  close: () => void;
}) {
  const { id, fields: d, owner, ref } = item;
  const write = useAdminWrite();
  const [busy, wait] = useState(false);
  const fields: Record<Source, Record<string, unknown>> = {
    users: {
      Name: d.name,
      Email: d.email,
      Role: d.role,
      Currency: d.currency,
      'Monthly salary': money(d.monthlySalary, d.currency),
      'Risk tolerance': d.riskTolerance,
      Phone: d.phoneNumber ? `${d.phoneCountryCode || ''} ${d.phoneNumber}` : null,
    },
    contactMessages: {
      Sender: d.name,
      Email: d.email,
      Received: when(d.createdAt),
      Status: d.status || 'New',
    },
    transactions: {
      Description: d.description,
      Date: String(d.date).slice(0, 10),
      Type: d.type,
      Category: d.category,
      Amount: money(d.amount, currency),
      Method: d.paymentMethod,
      Account: d.accountId || 'Unassigned',
    },
    budgets: {
      Category: d.category,
      Allocated: money(d.allocated, currency),
      State: d.isCompleted ? 'Completed' : 'Active',
    },
    investments: {
      Name: d.name,
      Symbol: d.symbol,
      Class: d.type,
      Quantity: d.quantity,
      'Purchase price': money(d.purchasePrice, currency),
      'Purchase date': String(d.purchaseDate).slice(0, 10),
      Cost: money(d.quantity * d.purchasePrice, currency),
    },
    plans: {
      Name: d.name,
      Tier: d.tier || 'Derived from name',
      Description: d.description,
      Monthly: money(d.price, 'USD'),
      Features: Array.isArray(d.features) ? d.features.join(' · ') : '',
      Featured: d.isPopular ? 'Yes' : 'No',
    },
    assets: {
      Name: d.name,
      Symbol: d.symbol,
      Class: d.type,
      Price: d.price,
      'Last updated': when(d.updatedAt),
    },
    sessions: {
      'Last seen': when(d.lastSeenAt),
      'First seen': when(d.createdAt),
      'Stored expiry': when(d.expiresAt),
    },
    payments: { Customer: d.customer, Paid: money(d.amount, d.currency, true), Date: when(d.created) },
    subscriptions: {
      Customer: d.customer,
      Subscription: d.subscription,
      Plan: d.plan || d.tier || (d.pro ? 'pro' : 'free'),
      Status: d.status,
      Created: when(d.created),
    },
    adminEvents: { Action: d.action, Target: d.target, Administrator: d.actor, When: when(d.createdAt) },
  };
  async function change(action: string, status?: string) {
    if (
      !status &&
      !confirm(
        `Delete this ${sources[source].toLowerCase()} record (${id})? This cannot be undone. ${source === 'plans' ? 'Existing billing subscriptions are unaffected.' : ''}`,
      )
    )
      return;
    wait(true);
    try {
      await write(action, [status ? { ref, op: 'update', fields: { status } } : { ref, op: 'delete' }]);
      toast({ title: action });
      if (!status) close();
    } catch {
      failure();
    } finally {
      wait(false);
    }
  }
  const uid = owner || (['sessions', 'subscriptions'].includes(source) ? id : '');
  return (
    <Sheet
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <SheetContent className="w-full sm:max-w-lg overflow-auto space-y-5">
        <SheetTitle>{sources[source]} · Details</SheetTitle>
        <SheetDescription className="break-all">{id}</SheetDescription>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(id);
              toast({ title: 'ID copied' });
            } catch {
              toast({ title: 'Copy unavailable' });
            }
          }}
        >
          Copy ID
        </Button>
        <dl className="divide-y border-y">
          {Object.entries(fields[source]).map(([key, v]) => (
            <div key={key} className="line text-sm py-3">
              <dt className="text-muted-foreground shrink-0">{key}</dt>
              <dd className="text-right font-medium break-all">{String(v ?? '—')}</dd>
            </div>
          ))}
        </dl>
        {source === 'budgets' && <Spending item={item} currency={currency} />}
        {source === 'users' && (
          <>
            <div className="grid gap-3">
              {['transactions', 'budgets', 'investments'].map((s) => (
                <Link
                  className="text-primary capitalize"
                  href={`/admin/${s}?owner=${encodeURIComponent(id)}`}
                  key={s}
                >
                  {s} →
                </Link>
              ))}
            </div>
            <Role item={item} />
          </>
        )}
        {source === 'contactMessages' && (
          <>
            <p className="panel text-sm whitespace-pre-wrap break-words">{String(d.message || '')}</p>
            <div className="flex flex-wrap gap-2">
              {['New', 'In progress', 'Resolved'].map((s) => (
                <Button
                  variant="outline"
                  key={s}
                  size="sm"
                  disabled={busy || s === (d.status || 'New')}
                  onClick={() => change(`Inbox: ${s}`, s)}
                >
                  {s}
                </Button>
              ))}
              {typeof d.email === 'string' && /^[^\s?&#:,]+@[^\s?&#:,]+$/.test(d.email) && (
                <Button asChild size="sm">
                  <a href={`mailto:${encodeURIComponent(d.email)}?subject=FinKeep%20support`}>
                    Reply by email
                  </a>
                </Button>
              )}
            </div>
          </>
        )}
        {source === 'assets' && <AssetEditor item={item} />}
        {source === 'plans' && (
          <PlanSheet plan={{ ...d, id } as Plan}>
            <Button>Edit plan</Button>
          </PlanSheet>
        )}
        {source === 'subscriptions' && (
          d.fields.provider === 'paypal' && d.fields.subscription && (
            <div className="border-t pt-4">
              <div className="space-y-3 text-sm">
                <Button
                  variant="outline"
                  onClick={() => window.location.href = paypalManagementUrl()}
                >
                  Manage in PayPal
                </Button>
                <p className="text-muted-foreground text-xs">
                  Status: <Strong>{d.fields.status || '—'}</Strong>
                  {d.fields.status === 'active' && ' · Active'}
                  {d.fields.status === 'canceled' && ' · Canceled'}
                  {d.fields.status === 'suspended' && ' · Suspended'}
                  {d.fields.status === 'expired' && ' · Expired'}
                </p>
              </div>
            </div>
          )}
          {['plans', 'contactMessages', 'investments', 'budgets'].includes(source) && (
            <div className="border-t pt-4">
              {owner && (
                <p className="hint mb-2">
                  Removal affects this user's records. Other transactions and history are retained.
                </p>
              )}
              <Button
                disabled={busy}
                variant="destructive"
                onClick={() => change(`${sources[source]} record deleted`)}
              >
                Delete record
              </Button>
            </div>
          )}
        )}
        {['plans', 'contactMessages', 'investments', 'budgets'].includes(source) && (
          <div className="border-t pt-4">
            {owner && (
              <p className="hint mb-2">
                Removal affects this user's records. Other transactions and history are retained.
              </p>
            )}
            <Button
              disabled={busy}
              variant="destructive"
              onClick={() => change(`${sources[source]} record deleted`)}
            >
              Delete record
            </Button>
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
            </button>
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
            {visible.map(({ item, title, detail, tag, value }) => (
              <div key={item.ref.path} className="flex items-center gap-3 px-4 border-b hover:bg-muted/40">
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
                <button
                  onClick={() => open(item.ref.path)}
                  className="flex flex-1 items-center gap-3 min-w-0 text-left py-4 text-sm"
                >
                  <div className="flex-1 min-w-0">
                    <b className="block truncate">{title}</b>
                    <span className="block truncate text-xs text-muted-foreground mt-1">{detail}</span>
                    <span className="sm:hidden text-primary text-xs">{tag}</span>
                  </div>
                  <span className="hidden sm-block w-32 truncate">
                    <span
                      className={`text-xs rounded-full font-medium px-2.5 py-1 ${['New', 'admin', 'active', 'Featured', 'Last 15 min', 'Income'].includes(tag) ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground'}`}
                    >
                      {tag}
                    </span>
                  </span>
                  <span className="text-right max-w-[42%] sm:w-48 text-xs sm:text-sm">{value}</span>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </button>
              </div>
            ))}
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
      </SheetContent>
    </Sheet>
  );
}
'use client';

import { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  Crown,
  Layers,
  Loader2,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { collection, orderBy, query } from 'firebase/firestore';
import { FirebaseContext, useMemoFirebase, useLiveCollection } from '@/firebase';
import { authenticatedFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import type { Plan } from '@/lib/types';
import {
  PLAN_CATALOG,
  PLAN_COMPARISON,
  PLAN_ORDER,
  planAtLeast,
  planName,
  type PlanTier,
} from '@/lib/plans';
import { cn } from '@/lib/utils';

const icons: Record<PlanTier, LucideIcon> = {
  free: Wallet,
  pro: Sparkles,
  ultra: Crown,
};

const tools = [
  {
    icon: Wallet,
    name: 'Everyday finances',
    text: 'Track income and expenses across your accounts. Set category budgets and savings goals.',
    href: '/dashboard/budgets',
    action: 'Open budgets',
  },
  {
    icon: ChartNoAxesCombined,
    name: 'Planning & forecasts',
    text: 'Test a purchase against your 30, 60 and 90-day forecasts, map goals and compare debt strategies.',
    href: '/dashboard/assistant',
    action: 'Open FinKeep AI',
  },
  {
    icon: ScanLine,
    name: 'Receipt capture',
    text: 'Turn a receipt into an expense with AI. Review the amount and category before saving.',
    href: '/dashboard/plan?view=scan',
    action: 'Scan a receipt',
  },
];

type AccountState = 'included' | 'loading' | 'error' | PlanTier;
type Props = { account?: AccountState; status?: string; offline?: boolean };
type Busy = PlanTier | 'portal' | null;

function docMatches(doc: Plan, tier: PlanTier) {
  return doc.tier === tier || doc.name.trim().toLowerCase() === tier;
}

function priceLabel(value: number) {
  if (value === 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function Plans({ account, status, offline }: Props) {
  const billing = process.env.NEXT_PUBLIC_BILLING === 'true';
  const context = useContext(FirebaseContext);
  const db = context?.firestore;
  const plansQuery = useMemoFirebase(
    () => (db && billing ? query(collection(db, 'plans'), orderBy('price')) : null),
    [db, billing],
  );
  const { data: plans } = useLiveCollection<Plan>(plansQuery);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [differences, filter] = useState(false);

  useEffect(() => {
    if (!billing) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('checkout');
    if (!result) return;
    setNotice(
      result === 'success'
        ? 'Payment approved. Your plan updates here as soon as the billing provider confirms it.'
        : result === 'pending'
          ? 'PayPal approved your subscription. Your plan will update once payment confirmation completes.'
          : result === 'cancelled'
            ? 'Checkout was cancelled. No charge was made.'
            : 'We could not confirm the checkout. Check your plan status here or contact support.',
    );
    params.delete('checkout');
    const query = params.toString();
    window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}`,
    );
  }, [billing]);

  const activePlan: PlanTier | null =
    account === 'free' || account === 'pro' || account === 'ultra' ? account : null;
  const manage =
    billing &&
    ((!!status && !['canceled', 'incomplete_expired', 'expired'].includes(status)) ||
      activePlan === 'pro' ||
      activePlan === 'ultra');
  const signedIn = !!account || !!context?.user;
  const destination = signedIn ? '/dashboard/pricing' : '/signup';
  const dashboardHref = signedIn ? '/dashboard' : '/signup';

  const label = !billing
    ? 'Full access included'
    : account === 'loading'
      ? 'Checking your plan…'
      : account === 'error'
        ? 'Plan unavailable'
        : activePlan
          ? `Current plan · ${planName(activePlan)}`
          : 'Choose a plan';

  const heading = !billing
    ? 'All tools, free to use.'
    : account === 'loading'
      ? 'Checking your plan…'
      : account === 'error'
        ? 'Plan unavailable'
        : activePlan === 'pro' || activePlan === 'ultra'
          ? `Your ${planName(activePlan)} subscription`
          : activePlan === 'free'
            ? 'You’re on Free'
            : 'Find your plan';

  const description = !billing
    ? 'Billing is currently disabled, so every Pro and Ultra feature is included for all accounts. The plans below show list pricing for when billing is enabled.'
    : manage
      ? `Subscription status: ${status || 'active'}. Review invoices, payment details and plan changes in PayPal.`
      : account === 'error'
        ? 'Your subscription couldn’t be verified. Reload before making billing changes.'
        : 'Start with everyday budgeting, step up to Pro for planning tools, or choose Ultra for the complete wealth toolkit.';

  async function openRequest(payload: Record<string, unknown>, busyKey: Busy = 'portal') {
    if (busy) return;
    setBusy(busyKey);
    setError('');
    setNotice('');
    try {
      const res = await authenticatedFetch('/api/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      let message = '';
      let url: unknown;
      try {
        const data = await res.json();
        url = data?.url;
        if (typeof data?.error === 'string') message = data.error;
      } catch {
        /* Fall back to the HTTP status message. */
      }
      if (!res.ok) throw new Error(message || 'We couldn’t open billing.');
      if (typeof url !== 'string' || !/^https:\/\//i.test(url))
        throw new Error('The billing link could not be opened.');
      location.assign(url);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'We couldn’t open billing. Check your connection and try again, or contact support.',
      );
      setBusy(null);
    }
  }

  async function checkout(requested: PlanTier) {
    if (requested === 'free') return;
    await openRequest({ action: 'pay-one-time', plan: requested }, requested);
  }

  async function openManage() {
    await openRequest({ action: 'manage' });
  }

  const visibleRows = PLAN_COMPARISON.filter(
    (row) => !differences || row.free !== row.pro || row.pro !== row.ultra,
  );
  const unavailable = account === 'loading' || account === 'error';
  const extraPlans = (plans || []).filter((plan) => !PLAN_ORDER.some((tier) => docMatches(plan, tier)));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="line flex-wrap">
        <h1 className="!text-3xl">{account ? 'My plan & billing' : 'Plans & pricing'}</h1>
        <Link href="/#contact" className="text-sm text-primary font-medium inline-flex items-center gap-1">
          Contact support <ArrowUpRight size={15} />
        </Link>
      </div>

      <section className="money-surface text-white p-6 sm:p-9 flex flex-wrap gap-6 justify-between items-center">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 text-emerald-100 px-3 py-1 text-xs font-semibold">
            <ShieldCheck size={16} />
            {label}
          </div>
          <h2 className="!text-3xl sm:!text-4xl mt-5 mb-3">{heading}</h2>
          <p className="text-sm text-emerald-50 leading-relaxed">{description}</p>
        </div>
        {!billing ? (
          <div className="sm:text-right">
            <div className="mb-4">
              <strong className="text-5xl tracking-tight">$0</strong> / month
            </div>
            <Button asChild className="rounded-full bg-lime-200 text-emerald-950 hover:bg-lime-100">
              <Link href={dashboardHref}>
                {signedIn ? 'Open dashboard' : 'Create free account'} <ArrowRight />
              </Link>
            </Button>
          </div>
        ) : manage ? (
          <Button
            onClick={() => void openManage()}
            disabled={busy !== null || offline || unavailable}
            className="rounded-full bg-lime-200 text-emerald-950 hover:bg-lime-100"
          >
            {busy === 'portal' ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
            Manage subscription
          </Button>
        ) : !signedIn ? (
          <Layers size={62} className="hidden lg:block text-lime-200 mr-6" strokeWidth={1.3} />
        ) : null}
      </section>

      {notice && (
        <p role="status" className="panel text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="panel text-destructive">
          {error}
        </p>
      )}
      {billing && account === 'error' && (
        <p role="alert" className="panel text-destructive">
          Your subscription couldn’t be verified. Reload before making billing changes.
        </p>
      )}

      {!billing && (
        <div className="metrics grid gap-4 lg:grid-cols-3">
          {tools.map(({ icon: Icon, name, text, href, action }) => (
            <section className="panel flex flex-col" key={name}>
              <div className="metric-icon">
                <Icon />
              </div>
              <h2>{name}</h2>
              <p className="hint flex-1">{text}</p>
              {signedIn && (
                <Link
                  className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                  href={href}
                >
                  {action}
                  <ArrowRight size={16} />
                </Link>
              )}
            </section>
          ))}
        </div>
      )}

      <div className="metrics grid gap-5 lg:grid-cols-3">
        {PLAN_ORDER.map((tier) => {
          const catalog = PLAN_CATALOG[tier];
          const doc = (plans || []).find((plan) => docMatches(plan, tier)) || null;
          const Icon = icons[tier];
          const current = billing && activePlan === tier;
          const price =
            tier === 'free'
              ? 0
              : typeof doc?.price === 'number' && doc.price > 0
                ? doc.price
                : catalog.price;
          const features = doc?.features?.length ? doc.features : catalog.features;
          const descriptionText = doc?.description?.trim() || catalog.description;
          const badge = current
            ? 'Current plan'
            : !billing && tier !== 'free'
              ? 'Included now'
              : (doc?.isPopular ?? catalog.isPopular)
                ? 'Most popular'
                : null;
          const full = tier === 'pro';
          const highlighted = !full && (doc?.isPopular ?? catalog.isPopular);
          const busyHere = busy === tier || (manage && busy === 'portal');
          const disabled = busy !== null || offline || unavailable;

          return (
            <section
              key={tier}
              className={cn(
                'panel flex flex-col !p-6',
                highlighted && 'border-primary ring-2 ring-primary/10',
                full && !current && 'border-primary/35',
                current && 'border-primary ring-2 ring-primary/20',
              )}
            >
              <div className="line">
                <div className="flex gap-3 items-center">
                  <span className="metric-icon">
                    <Icon />
                  </span>
                  <h2 className="!text-2xl">{planName(tier)}</h2>
                </div>
                {badge && (
                  <span
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-semibold',
                      current || (!billing && tier !== 'free')
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-accent text-accent-foreground',
                    )}
                  >
                    {badge}
                  </span>
                )}
              </div>
              <p className="hint">{descriptionText}</p>
              <div>
                <strong className="text-4xl">${priceLabel(price)}</strong>
                <span className="hint">
                  {' '}
                  {tier === 'free'
                    ? 'forever'
                    : catalog.billingModel === 'one-time'
                      ? `one-time · ${catalog.interval === 'year' ? '12 months' : '1 month'} access`
                      : 'USD / month'}
                </span>
              </div>
              <ul className="space-y-3 flex-1">
                {features.map((feature, index) => (
                  <li className="flex gap-2 text-sm" key={index}>
                    <Check size={17} className="text-primary shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {!billing ? (
                <Button asChild variant={tier === 'free' ? 'default' : 'outline'}>
                  <Link href={dashboardHref}>
                    {signedIn ? 'Open dashboard' : 'Create free account'}
                    <ArrowRight />
                  </Link>
                </Button>
              ) : unavailable ? (
                <Button variant="outline" disabled>
                  {account === 'loading' ? (
                    <>
                      <Loader2 className="animate-spin" /> Checking plan…
                    </>
                  ) : (
                    'Plan unavailable'
                  )}
                </Button>
              ) : !account ? (
                <Button
                  asChild
                  variant={tier === 'free' || tier === 'pro' ? 'outline' : 'default'}
                >
                  <Link href={destination}>
                    {tier === 'free' ? 'Start free' : `Choose ${planName(tier)}`}
                    <ArrowRight />
                  </Link>
                </Button>
              ) : !activePlan ? null : tier === 'free' ? (
                activePlan === 'free' ? (
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Open dashboard</Link>
                  </Button>
                ) : manage ? (
                  <Button
                    variant="outline"
                    onClick={() => void checkout('pro')}
                    disabled={disabled}
                  >
                    {busyHere ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
                    Change plan
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Open dashboard</Link>
                  </Button>
                )
              ) : activePlan === tier ? (
                manage ? (
                  <Button onClick={() => void openManage()} disabled={disabled}>
                    {busyHere ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
                    Manage subscription
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Open dashboard</Link>
                  </Button>
                )
              ) : planAtLeast(activePlan, tier) ? (
                manage ? (
                  <Button
                    variant="outline"
                    onClick={() => void checkout(tier)}
                    disabled={disabled}
                  >
                    {busyHere ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
                    Change plan
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Included in {planName(activePlan)}</Link>
                  </Button>
                )
              ) : manage ? (
                <Button
                  variant={tier === 'pro' ? 'default' : 'outline'}
                  onClick={() => void checkout(tier)}
                  disabled={disabled}
                >
                  {busyHere ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
                  Change plan
                </Button>
              ) : (
                <Button
                  variant={tier === 'pro' ? 'default' : 'outline'}
                  onClick={() => void checkout(tier)}
                  disabled={disabled}
                >
                  {busyHere ? <Loader2 className="animate-spin" /> : <ArrowUpRight />}
                  {tier === 'pro' ? 'Upgrade to Pro' : 'Upgrade to Ultra'}
                </Button>
              )}
            </section>
          );
        })}
      </div>

      <p className="hint">
        {billing
          ? 'Pro is a one-time $14.99 payment for 1 month of access. Ultra is a one-time $24.99 payment for 12 months of access. Confirm the final price, currency and terms in PayPal before paying. AI requests and scan attempts count toward monthly limits.'
          : 'Billing is off in this deployment. Plan cards are shown as a preview and no payment details are collected.'}
      </p>

      {extraPlans.map((plan) => (
        <details key={plan.id} className="panel">
          <summary className="cursor-pointer font-semibold">
            {plan.name} · ${plan.price} USD / month · not available online
          </summary>
          <p>{plan.description}</p>
          <ul>
            {plan.features.map((feature, index) => (
              <li key={index}>{feature}</li>
            ))}
          </ul>
        </details>
      ))}

      <section className="panel">
        <div className="line flex-wrap">
          <h2>{billing ? 'Compare plans' : 'Included features'}</h2>
          {billing && (
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary"
                checked={differences}
                onChange={(e) => filter(e.target.checked)}
              />
              Only differences
            </label>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm text-left">
            <thead>
              <tr className="text-muted-foreground">
                <th scope="col" className="pb-3">
                  Feature
                </th>
                {billing ? (
                  PLAN_ORDER.map((tier) => (
                    <th
                      key={tier}
                      scope="col"
                      className={cn(
                        'pb-3 pl-3 text-right',
                        activePlan === tier && 'text-primary',
                      )}
                    >
                      {planName(tier)}
                    </th>
                  ))
                ) : (
                  <th scope="col" className="pb-3 pl-3 text-right">
                    Your access
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.feature} className="border-t hover:bg-muted/50">
                  <th scope="row" className="py-3 pr-2 font-medium">
                    {row.feature}
                  </th>
                  {billing ? (
                    PLAN_ORDER.map((tier) => (
                      <td
                        key={tier}
                        className={cn(
                          'pl-3 text-right',
                          activePlan === tier
                            ? 'font-semibold text-primary'
                            : 'text-muted-foreground',
                        )}
                      >
                        {row[tier]}
                      </td>
                    ))
                  ) : (
                    <td className="pl-3 text-right font-semibold text-primary">{row.pro}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Billing questions</h2>
        {[
          [
            billing ? 'Where can I change my subscription?' : 'Will I be charged automatically?',
            billing
              ? 'Open My plan & billing from the dashboard, then choose Manage subscription to review invoices, payment details and plan changes in PayPal.'
              : 'No. Billing is disabled. A paid subscription requires a separate checkout.',
          ],
          [
            'What do Pro and Ultra add?',
            'Pro adds unlimited accounts, budgets and goals, higher AI limits, cash-flow forecasts and Scenario Lab, the Goal Roadmap, Spending Deep Dive, custom dashboard layout, Portfolio X-ray, the Debt Payoff Optimizer, the Monthly AI Advisor Report and printable PDF reports. Ultra adds everything in Pro plus higher AI and scan limits, advanced AI insights, priority support, custom reporting and team collaboration.',
          ],
          [
            'How do receipt scans work?',
            'Upload a receipt to create a draft transaction. AI tools require a configured service and an internet connection. Review every draft before saving.',
          ],
        ].map(([question, answer]) => (
          <details key={question} className="group border-t pt-4">
            <summary className="line text-sm font-semibold cursor-pointer">
              {question}
              <ChevronDown size={16} className="group-open:rotate-180 transition-transform" />
            </summary>
            <p className="mt-2 hint">{answer}</p>
          </details>
        ))}
        <Link href="/faq" className="block text-primary text-sm font-semibold">
          More questions →
        </Link>
      </section>
    </div>
  );
}

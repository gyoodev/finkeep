'use client';

import { useContext, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronDown,
  Crown,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { collection, orderBy, query } from 'firebase/firestore';
import { FirebaseContext, useMemoFirebase, useLiveCollection } from '@/firebase';
import { PayPalCheckout, type CheckoutSelection } from '@/components/paypal-checkout';
import { Button } from '@/components/ui/button';
import type { Plan } from '@/lib/types';
import {
  PLAN_CATALOG,
  PLAN_COMPARISON,
  PLAN_ORDER,
  addPlanMonths,
  planAtLeast,
  planName,
  resolvePlanPricing,
  type PlanTier,
} from '@/lib/plans';
import { cn } from '@/lib/utils';

const icons: Record<PlanTier, LucideIcon> = {
  free: Wallet,
  pro: Sparkles,
  ultra: Crown,
};

type AccountState = 'loading' | 'error' | PlanTier;
type Props = {
  account?: AccountState; status?: string; expiresAt?: string; startedAt?: string;
  periodMonths?: number; offline?: boolean;
};

function dateLabel(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { dateStyle: 'long' });
}

function docMatches(doc: Plan, tier: PlanTier) {
  return doc.tier === tier || doc.name.trim().toLowerCase() === tier;
}

function priceLabel(value: number) {
  if (value === 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function Plans({ account, status, expiresAt, startedAt, periodMonths, offline }: Props) {
  const context = useContext(FirebaseContext);
  const db = context?.firestore;
  const plansQuery = useMemoFirebase(
    () => (db ? query(collection(db, 'plans'), orderBy('price')) : null),
    [db],
  );
  const { data: plans } = useLiveCollection<Plan>(plansQuery);
  const [selection, select] = useState<CheckoutSelection | null>(null);
  const [notice, setNotice] = useState('');
  const [differences, filter] = useState(false);

  const activePlan: PlanTier | null =
    account === 'free' || account === 'pro' || account === 'ultra' ? account : null;
  const activePaid = activePlan === 'pro' || activePlan === 'ultra';
  const expiryLabel = dateLabel(expiresAt);
  const expiry = expiryLabel && expiresAt ? new Date(expiresAt) : null;
  const remaining = expiry ? Math.ceil((expiry.getTime() - Date.now()) / 86400000) : 0;
  const expired = activePlan === 'free' && (status === 'expired' || (expiry && remaining <= 0));
  const signedIn = !!account || !!context?.user;
  const destination = signedIn ? '/dashboard/pricing' : '/signup';

  const label =
    account === 'loading'
      ? 'Checking your plan…'
      : account === 'error'
        ? 'Plan unavailable'
        : activePlan
          ? activePaid ? 'Active · One-time payment' : expired ? 'Paid access expired' : 'Current plan · Free'
          : 'Choose a plan';

  const heading =
    account === 'loading'
      ? 'Checking your plan…'
      : account === 'error'
        ? 'Plan unavailable'
        : activePlan === 'pro' || activePlan === 'ultra'
          ? `Your ${planName(activePlan)} plan`
          : activePlan === 'free'
            ? 'You’re on Free'
            : 'Find your plan';

  const description = account === 'error'
      ? 'Your subscription couldn’t be verified. Reload before making billing changes.'
      : activePaid
        ? `To renew, select “Extend ${planName(activePlan)}” below and confirm your payment in PayPal. Renew early to keep your remaining time. If you let your plan expire, you’ll return to Free.`
        : expired
          ? `Your paid access ended${expiryLabel ? ` on ${expiryLabel}` : ''}. Choose Pro or Ultra below and pay with PayPal to restart access from the date of purchase.`
          : activePlan === 'free'
            ? 'Free has no expiry date. Choose Pro or Ultra for a one-time payment through PayPal. Paid access starts when payment is confirmed and never renews automatically.'
          : 'Start with everyday budgeting, step up to Pro for planning tools, or choose Ultra for the complete wealth toolkit.';

  const visibleRows = PLAN_COMPARISON.filter(
    (row) => !differences || row.free !== row.pro || row.pro !== row.ultra,
  );
  const unavailable = account === 'loading' || account === 'error';
  const extraPlans = (plans || []).filter((plan) => !PLAN_ORDER.some((tier) => docMatches(plan, tier)));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {selection && (
        <PayPalCheckout selection={selection} close={() => select(null)} complete={() => {
          select(null);
          setNotice('Payment confirmed. Your plan is active.');
          window.scrollTo({ top: 0 });
        }} />
      )}
      <div className="line flex-wrap">
        <h1 className="!text-3xl">{account ? 'My plan & billing' : 'Plans & pricing'}</h1>
        <Link href="/#contact" className="text-sm text-primary font-medium inline-flex items-center gap-1">
          Contact support <ArrowUpRight size={15} />
        </Link>
      </div>

      <section className="money-surface text-white p-6 sm:p-9 flex flex-wrap gap-6 justify-between items-center">
        <div className="max-w-2xl flex-1 basis-72">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 text-emerald-100 px-3 py-1 text-xs font-semibold">
            <ShieldCheck size={16} />
            {label}
          </div>
          <h2 className="!text-3xl sm:!text-4xl mt-5 mb-3">{heading}</h2>
          <p className="text-sm text-emerald-50 leading-relaxed">{description}</p>
        </div>
        {activePaid && (
          <div className="w-full sm:w-auto sm:min-w-72 rounded-2xl border border-white/15 bg-white/10 p-5 text-sm">
            <div className="flex items-center gap-2 text-emerald-100">
              <CalendarClock size={17} /> Access expires
            </div>
            <div className="mt-1 text-xl font-semibold">{expiryLabel ?? 'No expiry date recorded'}</div>
            {expiry && (
              <div className="mt-1 text-xs text-emerald-100">
                {expiry.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}
                {remaining > 0 && ` · ${remaining === 1 ? 'Less than a day' : `${remaining} days`} left`}
              </div>
            )}
            <dl className="mt-4 border-t border-white/15 pt-3 space-y-2 text-xs">
              {dateLabel(startedAt) && <div className="flex justify-between gap-3"><dt>Last activation</dt><dd>{dateLabel(startedAt)}</dd></div>}
              {(periodMonths === 1 || periodMonths === 12) && (
                <div className="flex justify-between gap-3"><dt>Last purchase</dt><dd>{periodMonths === 12 ? '12 months' : '1 month'}</dd></div>
              )}
              <div className="flex justify-between gap-3"><dt>Auto-renewal</dt><dd>Off</dd></div>
            </dl>
          </div>
        )}
        {!signedIn && (
          <Layers size={62} className="hidden lg:block text-lime-200 mr-6" strokeWidth={1.3} />
        )}
      </section>

      {notice && (
        <p role="status" className="panel text-sm">
          {notice}
        </p>
      )}

      <div className="metrics grid gap-5 lg:grid-cols-3">
        {PLAN_ORDER.map((tier) => {
          const catalog = PLAN_CATALOG[tier];
          const doc = (plans || []).find((plan) => docMatches(plan, tier)) || null;
          const Icon = icons[tier];
          const current = activePlan === tier;
          const pricing = resolvePlanPricing(doc, tier);
          const price = pricing.finalPrice;
          const hasPromo = pricing.promoEnabled && pricing.discountAmount > 0;
          const features = doc?.features?.length ? doc.features : catalog.features;
          const descriptionText = doc?.description?.trim() || catalog.description;
          const badge = current
            ? 'Current plan'
            : (doc?.isPopular ?? catalog.isPopular)
              ? 'Most popular'
              : null;
          const full = tier === 'pro';
          const highlighted = !full && (doc?.isPopular ?? catalog.isPopular);
          const checkout = () => {
            if (!context?.user) return;
            setNotice('');
            select({ plan: tier, price, interval: pricing.interval, uid: context.user.uid });
          };
          const lowerTierWhilePaid =
            activePaid && PLAN_ORDER.indexOf(tier) < PLAN_ORDER.indexOf(activePlan!);
          const disabled = !context?.user || offline || unavailable;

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
                      current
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
                <div className="flex flex-wrap items-baseline gap-2">
                  <strong className="text-4xl">${priceLabel(price)}</strong>
                  {hasPromo && (
                    <s className="text-muted-foreground text-sm">${priceLabel(pricing.listPrice)}</s>
                  )}
                  {hasPromo && (
                    <span className="rounded-full bg-accent text-primary px-2 py-0.5 text-xs font-semibold">
                      {pricing.promoPercent}% off
                    </span>
                  )}
                </div>
                <span className="hint">
                  {' '}
                  {tier === 'free'
                    ? 'forever'
                    : `one-time · ${pricing.interval === 'year' ? '12 months' : '1 month'} access`}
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

              {unavailable ? (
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
              ) : !activePlan ? null : activePlan === tier ? (
                activePaid ? (
                  <div className="space-y-2">
                    {expiry && remaining > 0 && (
                      <p className="text-sm text-muted-foreground">
                        Renew now for access until <strong className="text-foreground">
                          {dateLabel(addPlanMonths(expiry, pricing.interval === 'year' ? 12 : 1).toISOString())}
                        </strong>.
                      </p>
                    )}
                    <Button type="button" className="w-full" onClick={checkout} disabled={disabled}>
                      <ArrowUpRight />
                      Extend {planName(tier)} · ${price.toFixed(2)}
                    </Button>
                  </div>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/dashboard">Current plan · Open dashboard</Link>
                  </Button>
                )
              ) : lowerTierWhilePaid || planAtLeast(activePlan, tier) ? (
                <Button asChild variant="outline">
                  <Link href="/dashboard">Included in {planName(activePlan)}</Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant={tier === 'pro' ? 'default' : 'outline'}
                  onClick={checkout}
                  disabled={disabled}
                >
                  <ArrowUpRight />
                  {activePaid ? `Upgrade to ${planName(tier)}` : `Choose ${planName(tier)}`}
                </Button>
              )}
            </section>
          );
        })}
      </div>

      <p className="hint">
        Pro and Ultra are one-time purchases. Review the price and currency in PayPal before paying.
        AI requests and scan attempts count toward monthly limits.
      </p>

      {extraPlans.map((plan) => (
        <details key={plan.id} className="panel">
          <summary className="cursor-pointer font-semibold">
            {plan.name} · ${priceLabel(plan.price)} USD {plan.interval === 'year' ? '/ year' : '/ month'} · not available online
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
          <h2>Compare plans</h2>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary"
              checked={differences}
              onChange={(e) => filter(e.target.checked)}
            />
            Only differences
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm text-left">
            <thead>
              <tr className="text-muted-foreground">
                <th scope="col" className="pb-3">
                  Feature
                </th>
                {PLAN_ORDER.map((tier) => (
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
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.feature} className="border-t hover:bg-muted/50">
                  <th scope="row" className="py-3 pr-2 font-medium">
                    {row.feature}
                  </th>
                  {PLAN_ORDER.map((tier) => (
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
                  ))}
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
            'Do paid plans renew automatically?',
            'No. You can buy again before expiry to extend access. Your remaining time carries forward.',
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

'use client';

import { useState } from 'react';
import { addDays, addMonths, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { day } from '@/lib/finance';
import type { RecordKind, SavedRecord } from '@/lib/ultra-records';
import { useWorkspace } from '../../workspace';
import { useRecords } from './use-records';

const descriptions = {
  business: [
    'Merchant or purpose',
    'Expense',
    'Business records are separate from personal transactions. Use the reporting month to review totals.',
  ],
  dividends: [
    'Ticker or fund',
    'Payout received',
    'Log each dividend. Estimates use the latest payment and frequency per ticker, assuming payouts stay constant.',
  ],
  events: [
    'Event',
    'Target cost',
    'Plan a wedding, move or other major expense. Update your saved amount as you go.',
  ],
  challenge: [
    'Challenge name',
    'Savings goal',
    'Generate a weekly savings schedule. Updating progress does not move money or change account balances.',
  ],
  fx: [
    'Asset or account',
    'Foreign value',
    'Enter a holding and its exchange rate. Totals reflect your saved rates, not live quotes.',
  ],
};

function NumberField({
  name,
  label,
  initial = 0,
  min = 0,
  max = 1e12,
  step = '0.01',
}: {
  name: string;
  label: string;
  initial?: number;
  min?: number;
  max?: number;
  step?: string;
}) {
  return (
    <label className="entry">
      {label}
      <input
        className="field"
        name={name}
        type="number"
        step={step}
        required
        min={min}
        max={max}
        defaultValue={initial || (min ? '' : 0)}
      />
    </label>
  );
}

export function Ledger({ view }: { view: RecordKind }) {
  const { currency, money, f, month } = useWorkspace();
  const { rows, busy, error, run } = useRecords<SavedRecord>({ action: 'list', kind: view });
  const [name, value, note] = descriptions[view];
  const today = parseISO(f.today);
  const visible = rows.filter((r) => r.currency === currency);
  const total = visible.reduce((n, r) => n + r.amount * (r.kind === 'fx' ? r.rate : 1), 0);
  const byCategory = new Map<string, number>();
  const latest = new Map<string, Extract<SavedRecord, { kind: 'dividends' }>>();
  for (const row of visible) {
    if (row.kind === 'business' && row.date.startsWith(month))
      byCategory.set(row.category, (byCategory.get(row.category) ?? 0) + row.amount);
    if (row.kind === 'dividends' && !latest.has(row.label)) latest.set(row.label, row);
  }
  const annual = [...latest.values()].reduce((n, r) => n + r.amount * r.frequency, 0);
  return (
    <>
      <p className="hint">
        {note} Only {currency} records are shown. Access requires Ultra.
      </p>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const text = (key: string) => String(data.get(key) ?? '').trim();
          const record = {
            kind: view,
            currency,
            label: view === 'dividends' ? text('label').toUpperCase() : text('label'),
            amount: Number(text('amount')),
            date: text('date'),
            category: text('category'),
            frequency: Number(text('frequency')),
            saved: Number(text('saved')),
            weeks: Number(text('weeks')),
            cost: Number(text('cost')),
            source: text('source').toUpperCase(),
            rate: Number(text('rate')),
          };
          if (await run({ action: 'save', record })) form.reset();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="entry">
            {name}
            <input className="field" name="label" required maxLength={120} />
          </label>
          <NumberField label={`${value}${view === 'fx' ? '' : ` (${currency})`}`} name="amount" min={0.01} />
          <label className="entry">
            {view === 'events' ? 'Event date' : view === 'challenge' ? 'Start date' : 'Date'}
            <input
              className="field"
              type="date"
              name="date"
              required
              defaultValue={view === 'events' ? day(addMonths(today, 6)) : f.today}
              max={view === 'dividends' ? f.today : undefined}
            />
          </label>
          {view === 'business' && (
            <label className="entry">
              Category
              <input
                className="field"
                name="category"
                required
                maxLength={120}
                placeholder="Travel, supplies…"
              />
            </label>
          )}
          {view === 'dividends' && (
            <>
              <NumberField name="cost" label="Total holding cost for yield" />
              <label className="entry">
                Payout frequency
                <select className="field" name="frequency" defaultValue="4">
                  <option value="12">Monthly</option>
                  <option value="4">Quarterly</option>
                  <option value="2">Twice a year</option>
                  <option value="1">Yearly</option>
                </select>
              </label>
            </>
          )}
          {(view === 'challenge' || view === 'events') && <NumberField name="saved" label="Already saved" />}
          {view === 'challenge' && (
            <NumberField name="weeks" label="Number of weeks" min={1} max={104} step="1" initial={12} />
          )}
          {view === 'fx' && (
            <>
              <label className="entry">
                Source currency
                <input
                  className="field uppercase"
                  name="source"
                  placeholder="EUR"
                  pattern="[A-Za-z]{3}"
                  required
                />
              </label>
              <NumberField
                name="rate"
                label={`${currency} per foreign unit`}
                min={0.00000001}
                max={1e8}
                step="any"
              />
            </>
          )}
        </div>
        <Button disabled={busy}>{view === 'challenge' ? 'Generate challenge' : 'Save record'}</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Updating…</p>}
      {visible.length > 0 && (
        <div className="money-surface text-white p-5 space-y-2">
          <p>
            {view === 'business'
              ? `Expenses · ${month}`
              : view === 'dividends'
                ? 'Dividends received'
                : view === 'fx'
                  ? 'Combined value'
                  : 'Combined target'}
          </p>
          <p className="text-2xl font-bold">
            {money(view === 'business' ? [...byCategory.values()].reduce((a, b) => a + b, 0) : total)}
          </p>
          {view === 'dividends' && <p>Projected yearly payments · {money(annual)}</p>}
          {[...byCategory].map(([category, amount]) => (
            <div className="line text-sm" key={category}>
              {category}
              <b>{money(amount)}</b>
            </div>
          ))}
        </div>
      )}
      <div className="line">
        <h2>Saved records · {visible.length}</h2>
        <Button variant="outline" disabled={busy} onClick={() => run()}>
          Refresh
        </Button>
      </div>
      {visible.map((r) => (
        <section key={r.id} className="panel">
          <div className="line flex-wrap">
            <b>{r.label}</b>
            <b>{money(r.kind === 'fx' ? r.amount * r.rate : r.amount)}</b>
          </div>
          <p className="hint">
            {r.date}
            {r.kind === 'business' && ` · ${r.category}`}
            {r.kind === 'fx' && ` · ${r.amount} ${r.source} × ${r.rate}`}
          </p>
          {r.kind === 'dividends' && latest.get(r.label) === r && (
            <p className="text-sm">
              Estimated next payment: {day(addMonths(parseISO(r.date), 12 / r.frequency))} ·{' '}
              {money(r.amount * r.frequency)} yearly
              {r.cost > 0 && ` · ${((r.amount * r.frequency * 100) / r.cost).toFixed(2)}% yield on cost`}
            </p>
          )}
          {(r.kind === 'events' || r.kind === 'challenge') && (
            <>
              <progress
                className="w-full accent-primary"
                max={r.amount}
                value={Math.min(r.amount, r.saved)}
              />
              <p>{money(Math.max(0, r.amount - r.saved))} remaining</p>
              {r.kind === 'events' ? (
                <p className="hint">
                  {r.saved >= r.amount
                    ? 'Fully funded'
                    : r.date <= f.today
                      ? 'Target date reached'
                      : `Save ${money((r.amount - r.saved) / Math.max(1, Math.ceil(differenceInCalendarDays(parseISO(r.date), today) / 7)))} per week until the event.`}
                </p>
              ) : (
                <details>
                  <summary className="cursor-pointer">
                    Weekly schedule · {money(r.amount / r.weeks)} per week
                  </summary>
                  {Array.from({ length: r.weeks }, (_, i) => {
                    const target = Math.round((r.amount * 100 * (i + 1)) / r.weeks) / 100;
                    return (
                      <div key={i} className="line text-sm py-1">
                        <span>{day(addDays(parseISO(r.date), 7 * (i + 1)))}</span>
                        <b>
                          {r.saved >= target ? '✓ ' : ''}
                          {money(target)} total
                        </b>
                      </div>
                    );
                  })}
                </details>
              )}
              <form
                className="flex items-end gap-3 flex-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run({
                    action: 'progress',
                    kind: r.kind,
                    id: r.id,
                    saved: Number(new FormData(e.currentTarget).get('saved')),
                  });
                }}
              >
                <NumberField name="saved" label="Saved to date" initial={r.saved} />
                <Button variant="outline" disabled={busy}>
                  Update
                </Button>
              </form>
            </>
          )}
          <button
            className="text-destructive text-sm"
            disabled={busy}
            onClick={() => confirm(`Delete ${r.label}?`) && run({ action: 'remove', kind: view, id: r.id })}
          >
            Delete
          </button>
        </section>
      ))}
    </>
  );
}

export function Invoice() {
  const { f, money, currency, data } = useWorkspace();
  const [details, setDetails] = useState({
    From: data.userProfile?.name || '',
    'Bill to': '',
    Number: `INV-${format(parseISO(f.today), 'yyyyMMdd')}`,
    Issued: f.today,
    Due: day(addDays(parseISO(f.today), 30)),
    'Payment instructions': '',
  });
  const [lines, setLines] = useState([{ description: '', quantity: 1, price: 0 }]);
  const [tax, setTax] = useState(0);
  const subtotal = lines.reduce((n, l) => n + Math.round(l.price * l.quantity * 100) / 100, 0);
  const taxes = Math.round(subtotal * tax) / 100;
  return (
    <>
      <form
        className="panel no-print"
        onSubmit={(e) => {
          e.preventDefault();
          window.print();
        }}
      >
        <p className="hint">Drafts stay in this tab. Choose Print and select Save as PDF to keep a copy.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {(Object.keys(details) as (keyof typeof details)[]).map((key) => (
            <label key={key} className="entry">
              {key}
              <input
                className="field"
                required={key !== 'Payment instructions'}
                type={['Issued', 'Due'].includes(key) ? 'date' : 'text'}
                min={key === 'Due' ? details.Issued : undefined}
                value={details[key]}
                onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {lines.map((l, i) => (
          <div key={i} className="flex flex-wrap gap-2 items-end">
            {(['description', 'quantity', 'price'] as const).map((k) => (
              <label key={k} className="entry flex-1 min-w-24 capitalize">
                {k}
                <input
                  className="field"
                  required
                  type={k === 'description' ? 'text' : 'number'}
                  min={k === 'quantity' ? 0.01 : 0}
                  step="0.01"
                  max={1e9}
                  value={Number.isNaN(l[k]) ? '' : l[k]}
                  onChange={(e) =>
                    setLines(
                      lines.map((line, j) =>
                        i === j
                          ? { ...line, [k]: k === 'description' ? e.target.value : e.target.valueAsNumber }
                          : line,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <Button
              type="button"
              disabled={lines.length === 1}
              variant="outline"
              onClick={() => setLines(lines.filter((_, j) => j !== i))}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => setLines([...lines, { description: '', quantity: 1, price: 0 }])}
        >
          Add line
        </Button>
        <label className="entry">
          Tax (%)
          <input
            className="field"
            required
            type="number"
            min="0"
            max="100"
            step="any"
            value={tax}
            onChange={(e) => setTax(+e.target.value)}
          />
        </label>
        <Button disabled={!Number.isFinite(subtotal)}>Print / Save PDF</Button>
      </form>
      <article className="panel invoice-sheet">
        <div className="line flex-wrap">
          <h2>Invoice {details.Number}</h2>
          <b>{currency}</b>
        </div>
        <p>
          From: {details.From}
          <br />
          Bill to: {details['Bill to']}
        </p>
        <p>
          Issued {details.Issued} · Due {details.Due}
        </p>
        {lines.map((l, i) => (
          <div className="line border-b pb-2" key={i}>
            <span>
              {l.description} · {l.quantity || 0} × {money(l.price || 0)}
            </span>
            <b>{money(l.quantity * l.price || 0)}</b>
          </div>
        ))}
        <div className="text-right">
          {Number.isFinite(subtotal) ? (
            <>
              Subtotal {money(subtotal)}
              <br />
              Tax {money(taxes)}
              <br />
              <strong>Total due {money(subtotal + taxes)}</strong>
            </>
          ) : (
            'Enter a quantity and price on every line.'
          )}
        </div>
        <p>{details['Payment instructions']}</p>
      </article>
    </>
  );
}

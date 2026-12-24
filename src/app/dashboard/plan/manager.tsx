'use client';
import { useState } from 'react';
import { useWorkspace } from '../workspace';
import { useAssetPrices } from '@/context/asset-price-context';
import { day, signed, sum, type Kind, type Item } from '@/lib/finance';
import { addMonths } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { currencies } from '@/lib/currencies';
import { Pencil, Trash2 } from 'lucide-react';
import { categoryIcons } from '@/lib/data';
import { PLAN_LIMITS } from '@/lib/plans';

const notes: Record<Kind, string> = {
  accounts:
    'Enter balances before recorded transactions. Use negative balances for credit owed. Enter transactions and transfers in your profile currency. Update exchange rates manually.',
  goals:
    'Reserve existing cash for a goal. Edit the amount saved as you reach milestones. Goals do not add assets.',
  debts:
    'Track principal separately from interest. Avoid including the same debt as a negative account. Add recurring payments in the calendar for forecasting.',
  recurring:
    'Plan a payday, renewal or one-time bill. Confirm each occurrence when paid. Choose Salary for your payday.',
  splits:
    'Split an expense evenly with named participants, including yourself. Track repayments separately from your transaction history.',
  transfers: 'Move money between accounts without counting it as income or spending.',
  watchlist: 'Track stored reference prices. Quotes may be outdated.',
  snapshots: '',
};
export function Manager({ kind }: { kind: Kind }) {
  const { f, data, currency, money, write, edit, plus } = useWorkspace();
  const { assets, prices } = useAssetPrices();
  const [selected, select] = useState<Partial<Item>>({});
  const [unit, setUnit] = useState(currency);
  const [revision, reset] = useState(0);
  const list = f.of(kind);
  const account = kind === 'accounts',
    goal = kind === 'goals',
    debt = kind === 'debts',
    repeat = kind === 'recurring',
    transfer = kind === 'transfers',
    watch = kind === 'watchlist',
    split = kind === 'splits';
  const name = (id: string) => f.accounts.find((a) => a.id === id)?.name || 'Unassigned';
  function change(i: Partial<Item> = {}) {
    select(i);
    setUnit(i.currency || currency);
    reset((n) => n + 1);
  }
  function remove(i: Item) {
    if (
      account &&
      (data.transactions.some((t) => t.accountId === i.id) ||
        f.of('transfers').some((t) => [t.from, t.to].includes(i.id)))
    )
      return alert('Reassign transactions and remove linked transfers first.');
    if (confirm(`Remove ${i.name}? Recorded transactions are retained.`)) {
      write([i], true);
      change();
    }
  }
  const annual = sum(
    list.filter((i) => i.type === 'Expense'),
    (i) => i.amount * { Weekly: 52, Monthly: 12, Yearly: 1, Once: 0 }[i.cycle],
  );
  return (
    <>
      <p className="hint">{notes[kind]}</p>
      {account && (
        <div className="line panel">
          <b>All accounts {money(f.cash)}</b>Unassigned {money(f.balance(''))}
        </div>
      )}
      {repeat && (
        <div className="panel">
          <h2>Annual recurring cost · {money(annual)}</h2>
          {f.suggestions.map((t) => (
            <Button
              variant="outline"
              key={t.id}
              onClick={() =>
                change({
                  name: t.description,
                  amount: t.amount,
                  date: day(addMonths(new Date(t.date), 1)),
                  category: t.category,
                })
              }
            >
              Review possible renewal: {t.description}
            </Button>
          ))}
          <Upcoming />
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)] items-start">
        <div className="space-y-4 min-w-0">
          {!list.length && (
            <div className="panel border-dashed">
              <h2>Nothing tracked yet</h2>
              <p className="hint">Use the form to add your first record.</p>
            </div>
          )}
          {list.map((i) => {
            const progress = debt ? i.amount - f.remaining(i) : i.progress;
            const people = i.category
              .split(',')
              .map((p) => p.trim())
              .filter(Boolean);
            const price = prices[i.name];
            const units =
              10 **
              (new Intl.NumberFormat(undefined, { style: 'currency', currency }).resolvedOptions()
                .maximumFractionDigits ?? 2);
            const minor = Math.round(i.amount * units);
            const share = (index: number) =>
              money((Math.floor(minor / people.length) + (index < minor % people.length ? 1 : 0)) / units);
            return (
              <article className="panel" key={i.id}>
                <div className="line">
                  <h2>{transfer ? `${name(i.from)} → ${name(i.to)}` : i.name}</h2>
                  <div className="flex">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit"
                      onClick={() => {
                        change(i);
                        document.getElementById('editor')?.scrollIntoView({ block: 'center' });
                      }}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Remove" onClick={() => remove(i)}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
                {account && (
                  <p>
                    {i.category} · {money(f.balance(i.id) / i.rate, i.currency)}{' '}
                    {i.currency !== currency && `≈ ${money(f.balance(i.id))}`}
                  </p>
                )}
                {watch && (
                  <p>
                    {price == null ? 'Reference unavailable' : money(price)} ·{' '}
                    {assets.find((a) => a.symbol === i.name)?.name}
                  </p>
                )}
                {transfer && (
                  <p>
                    {i.date} · {money(i.amount)}
                  </p>
                )}
                {repeat && (
                  <p>
                    {i.cycle} from {i.date} · {money(signed(i))} · {i.category}
                  </p>
                )}
                {split && (
                  <>
                    <p>
                      {money(i.amount)} · {people.length} participants
                    </p>
                    {people.map((p, index) => (
                      <label key={p} className="block">
                        <input
                          type="checkbox"
                          checked={i.to.split(',').includes(p)}
                          onChange={(e) =>
                            write([
                              {
                                ...i,
                                to: (e.target.checked
                                  ? [...i.to.split(','), p]
                                  : i.to.split(',').filter((s) => s !== p)
                                )
                                  .filter(Boolean)
                                  .join(','),
                              },
                            ])
                          }
                        />{' '}
                        {p} · {share(index)} · settled
                      </label>
                    ))}
                    <Button
                      variant="outline"
                      onClick={() =>
                        navigator.clipboard.writeText(
                          `${i.name}: ${people.map((p, index) => `${p} ${share(index)}`).join(', ')}`,
                        )
                      }
                    >
                      Copy split to share
                    </Button>
                  </>
                )}
                {(goal || debt) && (
                  <>
                    <div className="line">
                      {money(progress)} / {money(i.amount)}
                      <b>{Math.floor((progress / i.amount) * 100)}%</b>
                    </div>
                    <Progress value={Math.min(100, (progress / i.amount) * 100)} />
                    <p className="hint">
                      {i.date} · {money(i.amount - progress)} remaining{' '}
                      {goal &&
                        `· ${progress >= i.amount ? 'Goal reached' : `Next milestone ${25 * (1 + Math.floor((progress * 4) / i.amount))}%`}`}
                    </p>
                  </>
                )}
                {debt && (
                  <>
                    <p>
                      {i.rate}% APR · est. interest next month {money((f.remaining(i) * i.rate) / 1200)}
                    </p>
                    <Button
                      disabled={!f.remaining(i)}
                      onClick={() =>
                        edit({ debtId: i.id, category: 'Debt', description: i.name, type: 'Expense' })
                      }
                    >
                      Record installment
                    </Button>
                  </>
                )}
              </article>
            );
          })}
        </div>
        <form
          className="panel"
          id="editor"
          key={revision}
          onSubmit={(e) => {
            e.preventDefault();
            if (!plus && !selected.id && ((account && list.length >= PLAN_LIMITS.free.accounts) || (goal && list.length >= PLAN_LIMITS.free.goals)))
              return alert(
                `Free includes ${PLAN_LIMITS.free.accounts} accounts and ${PLAN_LIMITS.free.goals} goals. See Upgrade to Plus for unlimited tracking.`,
              );
            const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const item: Item = {
              id: selected.id || '',
              kind,
              name: fields.name?.trim() || 'Transfer',
              amount: Number(fields.amount || 0),
              date: fields.date || f.today,
              progress: Number(fields.progress || 0),
              rate: Number(fields.rate ?? 1),
              currency: unit,
              from: fields.from || '',
              to: fields.to || selected.to || '',
              cycle: (fields.cycle || 'Once') as Item['cycle'],
              type: fields.type === 'Income' ? 'Income' : 'Expense',
              category: fields.category?.trim() || 'Other',
            };
            if (transfer) {
              item.to = fields.to;
              if (item.from === item.to) return alert('Choose two different accounts.');
            }
            if (
              (goal || debt) &&
              item.progress +
                sum(
                  data.transactions.filter((t) => t.debtId === item.id),
                  (t) => t.principal || 0,
                ) >
                item.amount
            )
              return alert('Progress exceeds the total.');
            if (split) {
              const people = item.category.split(',').map((s) => s.trim());
              if (people.length < 2 || people.includes('') || new Set(people).size !== people.length)
                return alert('Enter at least two unique names, separated by commas.');
            }
            write([item]);
            change();
          }}
        >
          <h2>
            {selected.id ? 'Edit' : 'New'}{' '}
            {
              {
                accounts: 'account',
                goals: 'goal',
                recurring: 'schedule',
                debts: 'loan',
                transfers: 'transfer',
                splits: 'split',
                watchlist: 'symbol',
                snapshots: 'snapshot',
              }[kind]
            }
          </h2>
          {!transfer && (
            <label className="entry">
              {watch ? 'Asset symbol' : 'Name'}
              <input
                className="field"
                name="name"
                required
                maxLength={100}
                pattern=".*\S.*"
                list={watch ? 'assets' : undefined}
                defaultValue={selected.name}
              />
            </label>
          )}
          <datalist id="assets">
            {assets.map((a) => (
              <option key={a.id} value={a.symbol}>
                {a.name}
              </option>
            ))}
          </datalist>
          {transfer &&
            ['from', 'to'].map((k) => (
              <label key={k} className="entry capitalize">
                {k}
                <select className="field" name={k} defaultValue={k === 'from' ? selected.from : selected.to}>
                  <option value="">Unassigned</option>
                  {f.accounts.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          {account && (
            <>
              <label className="entry">
                Account type
                <select name="category" className="field" defaultValue={selected.category}>
                  {['Bank', 'Cash', 'Credit card', 'Digital wallet', 'Savings'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="entry">
                Currency
                <select className="field" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  {currencies.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {!watch && (
            <label className="entry">
              {account ? 'Opening balance' : goal ? 'Target' : debt ? 'Starting principal' : 'Amount'} ({unit}
              )
              <input
                className="field"
                required
                name="amount"
                type="number"
                step=".01"
                min={account ? undefined : 0.01}
                defaultValue={selected.amount}
              />
            </label>
          )}
          {(goal || debt) && (
            <label className="entry">
              {goal ? 'Saved so far' : 'Principal paid before tracking'}
              <input
                className="field"
                required
                type="number"
                step=".01"
                min="0"
                name="progress"
                defaultValue={selected.progress ?? 0}
              />
            </label>
          )}
          {(debt || (unit !== currency && account)) && (
            <label className="entry">
              {debt ? 'APR (%)' : `1 ${unit} in ${currency}`}
              <input
                className="field"
                required
                type="number"
                step="any"
                min={debt ? 0 : 0.00000001}
                name="rate"
                defaultValue={selected.rate}
              />
            </label>
          )}
          {(transfer || goal || debt || repeat) && (
            <label className="entry">
              {repeat ? 'First occurrence' : transfer ? 'Transfer date' : 'Target date'}
              <input
                type="date"
                name="date"
                required
                min="1900-01-01"
                max={transfer ? f.today : '2100-12-31'}
                className="field"
                defaultValue={selected.date || f.today}
              />
            </label>
          )}
          {repeat && (
            <>
              <label className="entry">
                Frequency
                <select className="field" name="cycle" defaultValue={selected.cycle}>
                  <option>Monthly</option>
                  <option>Weekly</option>
                  <option>Yearly</option>
                  <option>Once</option>
                </select>
              </label>
              <label className="entry">
                Type
                <select name="type" className="field" defaultValue={selected.type}>
                  <option>Expense</option>
                  <option>Income</option>
                </select>
              </label>
              <label className="entry">
                Category
                <select name="category" className="field" defaultValue={selected.category}>
                  {[...Object.keys(categoryIcons), 'Debt'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {split && (
            <label className="entry">
              Participants (comma separated)
              <input name="category" required className="field" defaultValue={selected.category || 'Me, '} />
            </label>
          )}
          <div className="line">
            <Button>Save</Button>
            {selected.id && (
              <Button type="button" variant="ghost" onClick={() => change()}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}

export function Upcoming() {
  const { f, money, edit } = useWorkspace();
  return (
    <div className="space-y-2">
      {f.upcoming.slice(0, 10).map((i) => (
        <div key={i.id + i.date} className="line text-sm">
          <span>
            {i.date} · {i.name} · {money(signed(i))}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              edit({
                description: i.name,
                amount: i.amount,
                date: i.date,
                type: i.type,
                category: i.category,
                recurringId: i.id,
              })
            }
          >
            Record
          </Button>
        </div>
      ))}
    </div>
  );
}

'use client';
import { useState } from 'react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { categoryIcons, getCategoryIcon } from '@/lib/data';
import { useWorkspace } from './workspace';
import { dateKey, signed } from '@/lib/finance';
import type { Transaction } from '@/lib/types';
import { Pencil, Trash2 } from 'lucide-react';

export function EntrySheet() {
  const { draft: t, f, currency, edit, write, uid } = useWorkspace();
  if (!t) return null;
  const debt = f.debts.find((d) => d.id === t.debtId);
  return (
    <Sheet open onOpenChange={() => edit(null)}>
      <SheetContent side="bottom" className="rounded-t-3xl mx-auto max-w-xl max-h-[92dvh] overflow-auto">
        <SheetTitle>{t.id ? 'Edit transaction' : 'Review transaction'}</SheetTitle>
        <SheetDescription>Check the amount in {currency} and confirm to save.</SheetDescription>
        <form
          className="grid gap-4 grid-cols-2 mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const { amount, date, description, category, accountId } = fields;
            const principal = Number(fields.principal || 0);
            if (
              debt &&
              (principal > +amount || principal > f.remaining(debt) + (t.id ? t.principal || 0 : 0))
            )
              return alert('Principal exceeds payment or remaining loan.');
            write([
              {
                ...t,
                id: t.id || (t.recurringId ? `${t.recurringId}_${date}` : ''),
                userId: uid,
                type: fields.type as Transaction['type'],
                amount: +amount,
                description,
                category,
                date,
                accountId,
                principal,
                paymentMethod: fields.paymentMethod as Transaction['paymentMethod'],
              },
            ]);
            edit(null);
          }}
        >
          <label className="entry">
            Type
            <select name="type" className="field" defaultValue={t.type || 'Expense'}>
              <option>Expense</option>
              {!debt && <option>Income</option>}
            </select>
          </label>
          <label className="entry">
            Amount
            <input
              required
              type="number"
              step="0.01"
              min=".01"
              className="field"
              name="amount"
              defaultValue={t.amount}
            />
          </label>
          <label className="entry col-span-2">
            Description
            <input
              required
              pattern=".*\S.*"
              maxLength={150}
              className="field"
              name="description"
              defaultValue={t.description}
            />
          </label>
          <label className="entry">
            Date
            <input
              required
              type="date"
              readOnly={!!t.recurringId}
              name="date"
              className="field"
              defaultValue={t.date ? dateKey(t.date) : f.today}
            />
          </label>
          <label className="entry">
            Category
            <input
              required
              list="categories"
              className="field"
              name="category"
              defaultValue={t.category || 'Other'}
            />
          </label>
          <datalist id="categories">
            {Object.keys(categoryIcons).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
          <label className="entry">
            Account
            <select className="field" name="accountId" defaultValue={t.accountId}>
              <option value="">Unassigned</option>
              {f.accounts.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </label>
          <label className="entry">
            Method
            <select className="field" name="paymentMethod" defaultValue={t.paymentMethod}>
              <option>Bank Transfer</option>
              <option>Cash</option>
              <option>Credit Card</option>
            </select>
          </label>
          {debt && (
            <label className="entry col-span-2">
              Principal paid (excluding interest)
              <input
                className="field"
                required
                name="principal"
                type="number"
                min="0"
                step=".01"
                defaultValue={t.principal}
              />
            </label>
          )}
          <Button className="col-span-2">Confirm transaction</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function Activity({ rows }: { rows: Transaction[] }) {
  const { money, edit, write, f } = useWorkspace();
  const [swipe, setSwipe] = useState('');
  const [start, setStart] = useState(0);
  if (!rows.length)
    return (
      <Button variant="outline" onClick={() => edit({})}>
        Add a transaction
      </Button>
    );
  return (
    <div className="divide-y">
      {rows.map((t) => {
        const Icon = getCategoryIcon(t.category);
        return (
          <div
            key={t.id}
            className="line py-3"
            onTouchStart={(e) => setStart(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              const delta = e.changedTouches[0].clientX - start;
              if (Math.abs(delta) > 50) setSwipe(delta < 0 ? t.id : '');
            }}
          >
            <button className="flex items-center gap-3 text-left min-w-0 flex-1" onClick={() => edit(t)}>
              <span className="rounded-xl p-2 bg-accent text-primary">
                <Icon size={17} />
              </span>
              <span className="min-w-0">
                <strong className="block text-sm truncate">{t.description}</strong>
                <span className="text-xs text-muted-foreground">
                  {dateKey(t.date)} · {t.category} {f.accounts.find((a) => a.id === t.accountId)?.name}
                </span>
              </span>
            </button>
            {swipe === t.id ? (
              <button aria-label="Edit" onClick={() => edit(t)}>
                <Pencil size={16} />
              </button>
            ) : (
              <strong className={`text-sm ${t.type === 'Income' ? 'text-primary' : ''}`}>
                {money(signed(t))}
              </strong>
            )}
            <button
              aria-label={`Delete ${t.description}`}
              className="text-muted-foreground hover:text-destructive p-1"
              onClick={() => {
                if (confirm(`Remove ${t.description}?`)) write([t], true);
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

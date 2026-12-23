'use client';
import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { addDays, startOfISOWeek, parseISO } from 'date-fns';
import { useFirebase } from '@/firebase';
import { dateKey, day } from '@/lib/finance';
import { authenticatedFetch } from '@/lib/api';
import { useWorkspace } from './workspace';

export function WeeklyInsight() {
  const { uid, currency, f, offline } = useWorkspace();
  const { firestore } = useFirebase();
  const [message, set] = useState('');
  const week = day(startOfISOWeek(parseISO(f.today)));
  useEffect(() => {
    if (!localStorage.getItem(`weekly-${uid}`) || offline) return;
    let active = true;
    async function load() {
      const ref = doc(firestore, 'users', uid, 'insights', week);
      const previous = await getDoc(ref);
      if (!active) return;
      if (previous.exists()) {
        set(previous.data().spendingSummary);
        return;
      }
      const since = day(addDays(parseISO(f.today), -6));
      const categories: Record<string, number> = Object.create(null);
      for (const row of f.posted) {
        if (row.type === 'Expense' && dateKey(row.date) >= since)
          categories[row.category] = (categories[row.category] || 0) + row.amount;
      }
      if (!f.weekly.income && !f.weekly.expenses) return;
      const result = await authenticatedFetch('/api/genkit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flow: 'summarizeSpendingHabits',
          input: {
            period: `Seven days through ${f.today} (${currency})`,
            monthlyIncome: f.weekly.income,
            totalExpenses: f.weekly.expenses,
            categoryExpenses: categories,
          },
        }),
      });
      if (!result.ok) throw Error();
      const { spendingSummary } = await result.json();
      await setDoc(ref, { spendingSummary });
      if (active) set(spendingSummary);
    }
    load().catch(() => {
      if (active) set('Weekly summary unavailable.');
    });
    return () => {
      active = false;
    };
  }, [uid, week, firestore, currency, offline]);
  return message ? <p className="mt-2">Weekly AI insight · {message}</p> : null;
}

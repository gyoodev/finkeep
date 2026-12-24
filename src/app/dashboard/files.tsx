'use client';
import { useState } from 'react';
import Papa from 'papaparse';
import { parseISO, isValid } from 'date-fns';
import { useWorkspace } from './workspace';
import type { Transaction } from '@/lib/types';
import { dateKey, signed } from '@/lib/finance';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function Files({ rows, report = false }: { rows: Transaction[]; report?: boolean }) {
  const { uid, currency, write, data, can } = useWorkspace();
  const [preview, review] = useState<Transaction[]>([]);
  const [message, setMessage] = useState('');
  const records = rows.map((t) => ({
    date: dateKey(t.date),
    description: t.description,
    amount: signed(t),
    category: t.category,
    currency,
  }));
  function load(file: File) {
    review([]);
    setMessage('');
    if (file.size > 1000000) return setMessage('Choose a CSV under 1 MB.');
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (s) => s.trim().toLowerCase(),
      complete: (result) => {
        if (result.errors.length || !result.data.length || result.data.length > 350)
          return setMessage('Check the CSV format. Import 1–350 rows at a time.');
        const entries: Transaction[] = [];
        for (const row of result.data) {
          const { date, description, amount, category } = row;
          if (
            !/^\d{4}-\d\d-\d\d$/.test(date) ||
            !isValid(parseISO(date)) ||
            !description?.trim() ||
            !/^[-+]?\d+(\.\d{1,2})?$/.test(amount) ||
            !Number.isFinite(+amount) ||
            !+amount ||
            (row.currency && row.currency !== currency)
          )
            return setMessage('Check dates, descriptions, signed amounts and currency. No rows imported.');
          entries.push({
            userId: uid,
            id: '',
            date,
            description,
            amount: Math.abs(+amount),
            type: +amount < 0 ? 'Expense' : 'Income',
            category: category || 'Other',
            paymentMethod: 'Bank Transfer',
          });
        }
        const key = (t: Transaction) => JSON.stringify([dateKey(t.date), t.description, signed(t)]);
        const known = new Set(data.transactions.map(key));
        const fresh = entries.filter((t) => {
          if (known.has(key(t))) return false;
          known.add(key(t));
          return true;
        });
        review(fresh);
        setMessage(`${fresh.length} new · ${entries.length - fresh.length} possible duplicates excluded`);
      },
      error: () => setMessage('Unable to open CSV.'),
    });
  }
  return (
    <div className="space-y-3 no-print">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!rows.length}
          onClick={() => {
            const link = document.createElement('a');
            link.download = 'finkeep.csv';
            link.href = URL.createObjectURL(
              new Blob([Papa.unparse(records, { escapeFormulae: /^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/ })], {
                type: 'text/csv',
              }),
            );
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          }}
        >
          Export CSV
        </Button>
        <Button
          variant="outline"
          disabled={!rows.length}
          onClick={async () => {
            const { default: writeExcel } = await import('write-excel-file/browser');
            await writeExcel([Object.keys(records[0]), ...records.map((r) => Object.values(r))]).toFile(
              'finkeep.xlsx',
            );
          }}
        >
          Excel
        </Button>
        {report &&
          (can('printReports') ? (
            <Button onClick={() => window.print()}>Print / Save PDF</Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/dashboard/pricing">Print / PDF · Pro</Link>
            </Button>
          ))}
      </div>
      {!report && (
        <details>
          <summary className="cursor-pointer">Import statement</summary>
          <p className="hint">
            CSV headers: date,description,amount,category · YYYY-MM-DD · negative expenses in {currency}.
            Imports go to Unassigned.
          </p>
          <input
            type="file"
            accept=".csv"
            className="field"
            onChange={(e) => {
              if (e.target.files?.[0]) load(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <p role="status">{message}</p>
          {!!preview.length && (
            <>
              <div className="max-h-48 overflow-auto">
                {preview.map((t, i) => (
                  <p key={i}>
                    {t.date} · {t.description} · {signed(t)}
                  </p>
                ))}
              </div>
              <Button
                onClick={() => {
                  write(preview);
                  review([]);
                  setMessage('');
                }}
              >
                Confirm import
              </Button>
            </>
          )}
        </details>
      )}
    </div>
  );
}

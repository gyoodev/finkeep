'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { maxFileSize, type Household as House, type VaultFile } from '@/lib/ultra-records';
import { useWorkspace } from '../../workspace';
import { useRecords } from './use-records';

export function Household() {
  const { rows, busy, run, error } = useRecords<House>({ action: 'households' });
  const { month, f, currency, uid, money } = useWorkspace();
  const [guest, setGuest] = useState('');
  const snapshot = { month, income: f.stats.income, expenses: f.stats.expenses, currency };
  return (
    <>
      <p className="hint">
        Invite a second Ultra member using their FinKeep UID. They can accept here after refreshing. Neither
        person shares any balances or transactions automatically. Remove connections before expiry if you want
        to stop sharing.
      </p>
      <section className="panel">
        <p className="text-sm">
          Your UID · <code className="select-all break-all">{uid}</code>
        </p>
        <form
          className="flex flex-wrap gap-3 items-end"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ action: 'invite', guest })) setGuest('');
          }}
        >
          <label className="entry flex-1 min-w-40">
            Other member’s UID
            <input className="field" required value={guest} onChange={(e) => setGuest(e.target.value)} />
          </label>
          <Button disabled={busy}>Invite</Button>
        </form>
        <p className="hint">
          Check the UID before sharing. Publishing replaces only your last snapshot. Ending a connection
          permanently removes both snapshots.
        </p>
      </section>
      <div className="line">
        <h2>Connections</h2>
        <Button variant="outline" disabled={busy} onClick={() => run()}>
          Refresh
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Updating…</p>}
      {!busy && !rows.length && !error && <p className="hint">No invitations yet.</p>}
      {rows.map((house) => {
        const owner = house.owner === uid;
        const mine = owner ? house.ownerTotals : house.guestTotals;
        const other = owner ? house.guestTotals : house.ownerTotals;
        const aligned =
          mine &&
          other &&
          mine.currency === currency &&
          other.currency === currency &&
          mine.month === other.month;
        return (
          <section className="panel" key={house.id}>
            <div className="line flex-wrap">
              <code className="break-all text-sm">{owner ? house.guest : house.owner}</code>
              <button
                disabled={busy}
                className="text-sm text-destructive"
                onClick={() =>
                  confirm('Remove this connection and its shared totals for both people?') &&
                  run({ action: 'leave', id: house.id })
                }
              >
                Remove
              </button>
            </div>
            {!house.accepted ? (
              owner ? (
                <p>Awaiting acceptance</p>
              ) : (
                <Button disabled={busy} onClick={() => run({ action: 'accept', id: house.id })}>
                  Accept invitation
                </Button>
              )
            ) : (
              <>
                {aligned && (
                  <div className="money-surface text-white p-5 space-y-2">
                    <p>Household net · {mine.month}</p>
                    <p className="text-2xl font-bold">
                      {money(mine.income + other.income - mine.expenses - other.expenses)}
                    </p>
                    <p>
                      Income {money(mine.income + other.income)} · Expenses{' '}
                      {money(mine.expenses + other.expenses)}
                    </p>
                  </div>
                )}
                {[mine, other].map((s, i) => (
                  <p key={i} className="text-sm">
                    {i ? 'Other member' : 'You'} ·{' '}
                    {s
                      ? `${s.month} · ${s.currency} ${s.income.toFixed(2)} income / ${s.expenses.toFixed(2)} expenses`
                      : 'Nothing shared'}
                  </p>
                ))}
                {!aligned && (
                  <p className="hint">Publish the same month and currency to see a combined balance.</p>
                )}
                <Button
                  disabled={busy}
                  onClick={() =>
                    confirm(
                      `Share ${month} income ${money(snapshot.income)} and expenses ${money(snapshot.expenses)} with ${owner ? house.guest : house.owner}?`,
                    ) && run({ action: 'publish', id: house.id, snapshot })
                  }
                >
                  Publish {month} totals
                </Button>
              </>
            )}
          </section>
        );
      })}
    </>
  );
}

export function Vault() {
  const { rows, busy, run, error } = useRecords<VaultFile>({ action: 'files' });
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <>
      <p className="hint">
        Store PDF, JPEG or PNG files up to 700 KiB each. Files stay in your private Firestore records,
        separate from household sharing. Keep originals elsewhere. Access requires Ultra.
      </p>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const file = new FormData(form).get('file');
          setProblem('');
          if (!(file instanceof File) || file.size > maxFileSize || !file.size)
            return setProblem('Choose a nonempty file up to 700 KiB.');
          setReading(true);
          try {
            const data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result).split(',')[1]);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            if (await run({ action: 'upload', label: file.name.slice(0, 120), data })) form.reset();
          } catch {
            setProblem('Could not read the file.');
          } finally {
            setReading(false);
          }
        }}
      >
        <label className="entry">
          Document
          <input
            className="field"
            name="file"
            type="file"
            required
            accept="image/png,image/jpeg,application/pdf"
          />
        </label>
        <Button disabled={busy || reading || rows.length >= 30}>
          {reading ? 'Uploading…' : 'Upload document'}
        </Button>
      </form>
      {(problem || error) && <p role="alert">{problem || error}</p>}
      <div className="line">
        <h2>{rows.length} of 30 files</h2>
        <Button disabled={busy} variant="outline" onClick={() => run()}>
          Refresh
        </Button>
      </div>
      {rows.map((file) => (
        <div key={file.id} className="panel">
          <b className="break-all">{file.label}</b>
          <p className="hint">
            {file.date.slice(0, 10)} · {Math.ceil(file.size / 1024)} KiB
          </p>
          <div className="line">
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => run({ action: 'download', id: file.id }, true)}
            >
              Download
            </Button>
            <button
              disabled={busy}
              className="text-sm text-destructive"
              onClick={() =>
                confirm(`Permanently delete ${file.label}?`) && run({ action: 'erase', id: file.id })
              }
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

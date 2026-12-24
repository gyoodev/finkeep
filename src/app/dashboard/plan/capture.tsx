'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useWorkspace } from '../workspace';
import { Button } from '@/components/ui/button';
import { authenticatedFetch } from '@/lib/api';
import { isValid, parseISO } from 'date-fns';

export function Capture() {
  const { currency, f, edit, money } = useWorkspace();
  const [text, set] = useState(''),
    [status, info] = useState(''),
    [upgrade, setUpgrade] = useState(false),
    [busy, wait] = useState(false);
  function speak() {
    const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Speech) return info('Voice recognition unavailable. Type the transaction instead.');
    const voice = new Speech();
    voice.onresult = (event: any) => {
      set(event.results[0][0].transcript);
      info('');
    };
    voice.onerror = () => info('Voice input failed. Check microphone permissions.');
    voice.start();
    info('Listening…');
  }
  return (
    <section className="panel">
      <h2>Transaction from text, voice or receipt</h2>
      <p className="hint">
        Your browser may process voice remotely. Review sends the text and optional image to Google AI. Remove
        sensitive details first. Nothing is saved until you confirm.
      </p>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const file = new FormData(e.currentTarget).get('image') as File;
          if (!file.size && !text.trim()) return info('Enter a description or select a receipt.');
          if (file.size > 2800000) return info('Choose an image under 2.8 MB.');
          wait(true);
          info('');
          setUpgrade(false);
          try {
            const image = file.size
              ? await new Promise<string>((ok, fail) => {
                  const reader = new FileReader();
                  reader.onload = () => ok(String(reader.result));
                  reader.onerror = fail;
                  reader.readAsDataURL(file);
                })
              : undefined;
            const res = await authenticatedFetch('/api/genkit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                flow: 'extractEntry',
                input: { text, image, today: f.today, currency },
              }),
            });
            if (!res.ok) {
              let message = `AI request failed (${res.status}). Check your connection or enter the transaction manually.`;
              try {
                const payload = await res.json();
                if (typeof payload?.error === 'string' && payload.error.trim()) message = payload.error;
              } catch {
                /* Keep the HTTP status fallback. */
              }
              info(message);
              setUpgrade(res.status === 403 || res.status === 429);
              return;
            }
            const { amount, type, description, date, category } = await res.json();
            if (!(amount > 0) || !isValid(parseISO(date)))
              return info(`Could not read the date or ${currency} amount. Try manual entry.`);
            edit({ amount, type, description, date, category });
          } catch (cause) {
            const detail = cause instanceof Error ? cause.message : '';
            info(
              detail && detail !== 'Failed to fetch'
                ? detail
                : 'AI unavailable. Check your connection and server configuration or enter manually.',
            );
          } finally {
            wait(false);
          }
        }}
      >
        <textarea
          className="field"
          placeholder="I spent $35 on dinner yesterday"
          value={text}
          maxLength={800}
          onChange={(e) => set(e.target.value)}
        />
        <input type="file" className="field" name="image" accept="image/jpeg,image/png,image/webp" />
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy}>{busy ? 'Reading…' : 'Review with AI'}</Button>
          <Button type="button" variant="outline" onClick={speak}>
            Dictate
          </Button>
          <Button type="button" variant="ghost" onClick={() => edit({})}>
            Manual entry
          </Button>
        </div>
        <p role="status">
          {status}{' '}
          {upgrade && (
            <Link href="/dashboard/pricing" className="font-semibold text-primary hover:underline">
              View plans →
            </Link>
          )}
        </p>
      </form>
      <p className="hint">
        Last seven days · {money(f.weekly.income)} received · {money(f.weekly.expenses)} spent ·{' '}
        {money(f.weekly.net)} net
      </p>
    </section>
  );
}

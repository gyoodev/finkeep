'use client';

import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import { authenticatedFetch } from '@/lib/api';
import { planName, type BillingInterval, type PlanTier } from '@/lib/plans';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

export type CheckoutSelection = { plan: PlanTier; interval: BillingInterval; price: number; uid: string };
type Config = { clientId: string; currency: string; environment: string };

async function post(uid: string, action: 'create-order' | 'capture-order', body: object) {
  for (const refresh of [false, true]) {
    const response = await authenticatedFetch(`/api/paypal/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    }, { uid, refresh });
    if (response.status === 401 && !refresh) continue;
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error || `PayPal checkout failed (${response.status}).`);
    return data;
  }
}

function Buttons({ selection, complete, capturing }: {
  selection: CheckoutSelection; complete: () => void; capturing: (value: boolean) => void;
}) {
  const [{ isRejected, isResolved }] = usePayPalScriptReducer();
  const [message, setMessage] = useState('');
  const [approved, markApproved] = useState(false);
  const pending = useRef(false);
  const { uid, plan, price, interval } = selection;
  if (isRejected) return <p role="alert">PayPal could not load. Check your connection or browser settings.</p>;
  if (!isResolved) return <p role="status">Loading PayPal…</p>;
  return <>
    {message && <p role="alert" className="text-sm">{message}</p>}
    <PayPalButtons
      fundingSource="paypal"
      disabled={approved}
      style={{ layout: 'vertical', label: 'pay', color: 'gold', height: 48 }}
      createOrder={async () => {
        setMessage('');
        try {
          const { id } = await post(uid, 'create-order', { plan, price, interval });
          if (!id) throw new Error('PayPal did not provide an order ID.');
          return id;
        } catch (error) {
          setMessage(error instanceof Error ? error.message : 'Could not start checkout.');
          throw error;
        }
      }}
      onApprove={async ({ orderID }) => {
        if (pending.current) return;
        pending.current = true;
        markApproved(true);
        capturing(true);
        setMessage('');
        try {
          const result = await post(uid, 'capture-order', { orderId: orderID });
          if (!result.success) throw new Error();
          complete();
        } catch {
          setMessage('Payment could not be confirmed. Check your PayPal activity and plan before paying again.');
        } finally {
          capturing(false);
        }
      }}
      onCancel={() => setMessage('Checkout cancelled. No payment was taken.')}
      onError={() => setMessage(previous => previous || 'PayPal could not complete checkout. Check payment status before retrying.')}
    />
  </>;
}

export function PayPalCheckout({ selection, close, complete }: {
  selection: CheckoutSelection; close: () => void; complete: () => void;
}) {
  const [config, setConfig] = useState<Config>();
  const [failed, setFailed] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const native = Capacitor.isNativePlatform();
  const origin = process.env.NEXT_PUBLIC_API_ORIGIN?.replace(/\/$/, '') || '';
  useEffect(() => {
    if (native) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let active = true;
    fetch(`${origin}/api/paypal/config`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.clientId || data.currency !== 'USD') throw new Error();
        if (active) setConfig(data);
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [native, origin]);
  return (
    <Dialog open onOpenChange={open => { if (!open && !capturing) close(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Pay for {planName(selection.plan)}</DialogTitle>
        <DialogDescription>
          ${selection.price.toFixed(2)} USD for {selection.interval === 'year' ? '12 months' : '1 month'} of access. One payment, no automatic renewal.
        </DialogDescription>
        {capturing && <p role="status">Confirming payment…</p>}
        {native && origin.startsWith('https://') ? (
          <a className="text-primary underline" href={`${origin}/dashboard/pricing`} target="_blank" rel="noopener noreferrer">Open checkout in your browser</a>
        ) : failed || native ? <p role="alert">PayPal is unavailable. Please contact support.</p> : config ? (
          <PayPalScriptProvider key={`${config.environment}:${config.clientId}:${config.currency}`}
            options={{ clientId: config.clientId, currency: config.currency, intent: 'capture', components: 'buttons' }}>
            <Buttons key={`${selection.uid}:${selection.plan}:${selection.interval}:${selection.price}`}
              selection={selection} complete={complete} capturing={setCapturing} />
          </PayPalScriptProvider>
        ) : <p role="status">Preparing checkout…</p>}
      </DialogContent>
    </Dialog>
  );
}

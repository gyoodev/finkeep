import { initializeFirebase } from '@/app/firebase-admin';
import { getMessaging } from 'firebase-admin/messaging';
import { analyze, type Item } from '@/lib/finance';
import type { Transaction, Budget } from '@/lib/types';

import { preflight, withApiCors } from '@/lib/cors';

export async function OPTIONS(request: Request) {
  return preflight(request);
}
// Invoke once a day from the deployment scheduler. Device notifications never contain amounts.
export async function POST(request: Request) {
  return withApiCors(request, await reminders(request));
}
async function reminders(request: Request) {
  if (
    !process.env.REMINDER_SECRET ||
    request.headers.get('authorization') !== `Bearer ${process.env.REMINDER_SECRET}`
  )
    return new Response(null, { status: 401 });
  const { db, app } = initializeFirebase();
  const now = new Date(),
    date = now.toISOString().slice(0, 10);
  const nowMs = now.getTime();
  let sent = 0;
  let expired = 0;

  // --- Daily one-time PayPal subscription expiry sweep ---
  const sweepRaw = Number(process.env.SUBSCRIPTION_SWEEP_DAYS ?? '30');
  const sweepDays = Number.isFinite(sweepRaw) && sweepRaw > 0 ? sweepRaw : 30;
  const sweepStartMs = nowMs - sweepDays * 86_400_000;
  const subsSnap = await db.collection('subscriptions').get();
  for (const subDoc of subsSnap.docs) {
    const data = subDoc.data();
    const status = String(data.status || '');
    const subscription = String(data.subscription || '');
    const provider = String(data.provider || '');
    // Sweep only active/active-like PayPal subscriptions
    if (provider !== 'paypal' || !['active', 'trialing'].includes(status)) continue;

    const expiryMs = data.expiresAt ? Date.parse(String(data.expiresAt)) : NaN;
    let isExpired = false;
    if (Number.isFinite(expiryMs)) {
      // One-time plans expire when their stored active period ends.
      isExpired = expiryMs <= nowMs;
    } else if (subscription) {
      // Legacy records without expiresAt fall back to the recent-payment window.
      const latestPay = await db
        .collection('payments')
        .where('subscription', '==', subscription)
        .orderBy('created', 'desc')
        .limit(1)
        .get();
      const latestCreatedMs = Number(latestPay.docs[0]?.data()?.created || 0) * 1000;
      isExpired = latestCreatedMs <= sweepStartMs;
    }
    if (!isExpired) continue;

    await subDoc.ref.update({
      status: 'expired',
      plan: 'free',
      tier: 'free',
      pro: false,
      ultra: false,
    });
    expired++;

    const uid = subDoc.id;
    const device = await db.collection('devices').doc(uid).get();
    const token = device.data()?.token;
    if (token) {
      try {
        await getMessaging(app).send({
          token,
          notification: {
            title: 'FinKeep',
            body: 'Your subscription has expired. Renew from Plans & pricing to restore access.',
          },
        });
        sent++;
      } catch {
        // Ignore invalid or expired device tokens.
      }
    }
  }

  for (const device of (await db.collection('devices').get()).docs) {
    if (device.data().lastSent === date) continue;
    const user = db.collection('users').doc(device.id);
    const load = async <T>(name: string) =>
      (await user.collection(name).get()).docs.map((d) => ({ ...d.data(), id: d.id }) as T);
    const [items, rows, budgets] = await Promise.all([
      load<Item>('planner'),
      load<Transaction>('transactions'),
      load<Budget>('budgets'),
    ]);
    const { alerts } = analyze(items, rows, [], budgets, date.slice(0, 7), now);
    if (!alerts.length) continue;
    try {
      await getMessaging(app).send({
        token: device.data().token,
        notification: { title: 'FinKeep', body: 'Your financial reminders are ready.' },
      });
      await device.ref.update({ lastSent: date });
      sent++;
    } catch (error: any) {
      if (error.code === 'messaging/registration-token-not-registered') await device.ref.delete();
    }
  }
  return Response.json({ sent, expired, sweep: sweepDays });
}
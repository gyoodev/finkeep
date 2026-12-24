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
  let sent = 0;

  // --- Daily expired/stale PayPal subscription sweep ---
  const sweepDays = Number(process.env.SUBSCRIPTION_SWEEP_DAYS ?? '30');
  const subsSnap = await db.collection('subscriptions').get();
  for (const subDoc of subsSnap.docs) {
    const data = subDoc.data();
    const status = String(data.status || '');
    const subscription = String(data.subscription || '');
    const provider = String(data.provider || '');
    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    const isOneTimeExpired = expiresAt && expiresAt < now;
    
    // Sweep only active/active-like PayPal subscriptions
    if (
      provider !== 'paypal' ||
      !['active', 'trialing'].includes(status) ||
      !subscription
    )
      continue;
    
    // Check if subscription has expired (either no recent payment or expiry date passed)
    let isExpired = false;
    
    // Check one-time expiry date
    if (isOneTimeExpired) {
      isExpired = true;
    }
    // Check no recent payment (existing logic)
    else {
      const latestPay = await db
        .collection('payments')
        .where('subscription', '==', subscription)
        .orderBy('created', 'desc')
        .limit(1)
        .get();
      const hasRecentPayment = latestPay.docs.length > 0 && Number(latestPay.docs[0].data()?.created || 0) > now.getTime() / 1000;
      if (!hasRecentPayment) {
        isExpired = true;
      }
    }
    
    if (isExpired) {
      // Mark as expired in Firestore
      await subDoc.ref.update({ status: 'expired' as const });
      // Send notification to affected user
      const uid = subDoc.id;
      const user = db.collection('users').doc(uid);
      const deviceSnap = await user.collection('devices').limit(1).get();
      const deviceDoc = deviceSnap.docs[0];
      if (deviceDoc?.data()?.token) {
        try {
          await getMessaging(app).send({
            token: deviceDoc.data().token,
            notification: { title: 'FinKeep', body: 'Your subscription has been marked expired. Please renew or contact support.' },
          });
          sent++;
        } catch {
          // ignore if token invalid
        }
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
  return Response.json({ sent, sweep: sweepDays });
}
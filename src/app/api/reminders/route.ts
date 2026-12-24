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
  return Response.json({ sent });
}

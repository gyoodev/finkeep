import { initializeFirebase } from '@/app/firebase-admin';
import { verifyBearerRequest } from '@/lib/server-auth';
import { preflight, withApiCors } from '@/lib/cors';
import { resolveSubscriptionPlan } from '@/lib/plans';
import {
  fileExtension,
  householdUpdate,
  maxFileSize,
  requestSchema,
  type Household,
} from '@/lib/ultra-records';

export const OPTIONS = preflight;

export async function POST(request: Request) {
  const reply = (data: unknown, status = 200) =>
    withApiCors(
      request,
      Response.json(data, {
        status,
        headers: { 'Cache-Control': 'private, no-store' },
      }),
    );
  const auth = await verifyBearerRequest(request);
  if (!auth.ok) return reply({ error: auth.error }, auth.status);
  if (auth.anonymous) return reply({ error: 'Sign in with a permanent account.' }, 403);
  if (Number(request.headers.get('content-length')) > 1_000_000)
    return reply({ error: 'File too large.' }, 413);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: 'Check the entered values and try again.' }, 400);
  const command = parsed.data;
  const { uid } = auth;
  const { db } = initializeFirebase();
  const unavailable = () => reply({ error: 'Record unavailable.' }, 404);
  try {
    const [user, sub] = await db.getAll(
      db.collection('users').doc(uid),
      db.collection('subscriptions').doc(uid),
    );
    if (user.data()?.role !== 'admin' && resolveSubscriptionPlan(sub.data()) !== 'ultra')
      return reply({ error: 'Ultra access required.' }, 403);
    const root = db.collection('ultraPrivate').doc(uid);
    const houses = db.collection('ultraHouseholds');
    const files = root.collection('files');
    const ok = () => reply({ success: true });
    switch (command.action) {
      case 'list': {
        const records = await root.collection(command.kind).orderBy('date', 'desc').get();
        return reply(records.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      case 'save':
        await root.collection(command.record.kind).add(command.record);
        return ok();
      case 'remove':
        await root.collection(command.kind).doc(command.id).delete();
        return ok();
      case 'progress':
        await root.collection(command.kind).doc(command.id).update({ saved: command.saved });
        return ok();
      case 'files': {
        const result = await files.select('date', 'label', 'size').orderBy('date', 'desc').get();
        return reply(result.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      case 'upload': {
        const bytes = Buffer.from(command.data, 'base64');
        const extension = fileExtension(bytes);
        if (!extension || bytes.length > maxFileSize)
          return reply({ error: 'Choose a PDF, PNG or JPEG up to 700 KiB.' }, 400);
        const saved = await db.runTransaction(async (tx) => {
          if ((await tx.get(files.select('size').limit(30))).size >= 30) return false;
          tx.create(files.doc(), {
            label: command.label,
            date: new Date().toISOString(),
            size: bytes.length,
            bytes,
            extension,
          });
          return true;
        });
        return saved ? ok() : reply({ error: 'Vault full. Delete a file to make space.' }, 409);
      }
      case 'download': {
        const file = (await files.doc(command.id).get()).data();
        if (!file) return unavailable();
        return withApiCors(
          request,
          new Response(new Uint8Array(file.bytes), {
            headers: {
              'Content-Type': 'application/octet-stream',
              'Content-Disposition': `attachment; filename="document.${file.extension}"`,
              'X-Content-Type-Options': 'nosniff',
              'Cache-Control': 'private, no-store',
            },
          }),
        );
      }
      case 'erase':
        await files.doc(command.id).delete();
        return ok();
      case 'households': {
        const result = await houses.where('members', 'array-contains', uid).get();
        return reply(result.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
      case 'invite': {
        const guest = command.guest;
        if (guest === uid) return reply({ error: 'Enter another person’s UID.' }, 400);
        const created = await db.runTransaction(async (tx) => {
          const owned = await tx.get(houses.where('owner', '==', uid));
          if (owned.size >= 10 || owned.docs.some((d) => d.get('guest') === guest)) return false;
          tx.create(houses.doc(), { owner: uid, guest, members: [uid, guest], accepted: false });
          return true;
        });
        return created ? ok() : reply({ error: 'Already invited or 10 household limit reached.' }, 409);
      }
      default: {
        const ref = houses.doc(command.id);
        const done = await db.runTransaction(async (tx) => {
          const house = (await tx.get(ref)).data();
          if (!house) return false;
          const update = householdUpdate(house as Household, uid, command);
          if (!update) return false;
          if (update === 'delete') tx.delete(ref);
          else tx.update(ref, update);
          return true;
        });
        return done ? ok() : unavailable();
      }
    }
  } catch {
    return reply({ error: 'Could not access your saved data. Refresh before retrying.' }, 503);
  }
}

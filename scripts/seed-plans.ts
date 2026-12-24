import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { matchesPlanSeed, PLAN_SEEDS } from '../src/lib/plan-seed';

for (const file of ['.env.local', '.env']) {
  const path = resolve(process.cwd(), file);
  if (existsSync(path)) config({ path, override: false });
}

async function main() {
  const { initializeFirebase } = await import('../src/app/firebase-admin');
  const { app, db } = initializeFirebase();
  const hasCredentialSource = !!(
    process.env.FIREBASE_SERVICE_ACCOUNT?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
    (process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim() &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim())
  );
  if (!app.options.projectId && !hasCredentialSource) {
    console.error(
      'Firebase project ID is missing. Set FIREBASE_ADMIN_PROJECT_ID or NEXT_PUBLIC_PROJECT_ID and configure Firebase Admin credentials.',
    );
    process.exitCode = 1;
    return;
  }

  try {
    const snapshot = await db.collection('plans').get();
    const batch = db.batch();
    const results: string[] = [];
    for (const seed of PLAN_SEEDS) {
      const existing = snapshot.docs.find((doc) => matchesPlanSeed(doc.data(), seed));
      const ref = existing?.ref ?? db.collection('plans').doc(seed.tier);
      batch.set(ref, seed, { merge: true });
      results.push(`${existing ? 'Updated' : 'Created'} ${seed.name} (${ref.path})`);
    }
    await batch.commit();
    for (const line of results) console.log(line);
    console.log('Firestore plans are ready.');
  } catch (error) {
    console.error(
      'Could not seed plans. Configure Firebase Admin credentials with FIREBASE_SERVICE_ACCOUNT JSON, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS, then retry.',
    );
    throw error;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

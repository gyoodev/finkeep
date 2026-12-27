import { cache } from 'react';
import { unstable_noStore as noStore } from 'next/cache';
import { initializeFirebase } from '@/app/firebase-admin';
import {
  defaultAppSettings,
  normalizeAppSettings,
  SETTINGS_COLLECTION,
  SETTINGS_DOC_ID,
  type AppSettings,
} from '@/lib/app-settings';

function canReadSettings(): boolean {
  // Static generation without Firebase Admin credentials should use defaults.
  if (process.env.NEXT_PHASE === 'phase-production-build') return false;
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT ||
      process.env.FIREBASE_ADMIN_PROJECT_ID ||
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL ||
      process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.FIREBASE_CONFIG ||
      process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.K_SERVICE ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCLOUD_PROJECT ||
      process.env.NEXT_PUBLIC_PROJECT_ID,
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Settings request timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loadServerAppSettings(): Promise<AppSettings> {
  // Admin settings can change at runtime, so server metadata/billing must not be
  // frozen into a build-time static cache.
  noStore();
  if (!canReadSettings()) return defaultAppSettings();
  try {
    const { db } = initializeFirebase();
    const snapshot = await withTimeout(
      db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).get(),
      1500,
    );
    return normalizeAppSettings(snapshot.exists ? snapshot.data() : undefined);
  } catch {
    // Missing credentials, rules or connectivity fall back to environment defaults.
    return defaultAppSettings();
  }
}

/** Settings for server rendering (deduplicated per request). */
export const getServerAppSettings = cache(loadServerAppSettings);

/** Fresh settings read for API routes and webhooks. */
export async function readServerAppSettings(): Promise<AppSettings> {
  return loadServerAppSettings();
}

/** Runtime billing always checks Firestore, including hosts using implicit credentials. */
export async function billingStatus() {
  try {
    const { app, db } = initializeFirebase();
    const clientProject = process.env.NEXT_PUBLIC_PROJECT_ID?.trim();
    if (clientProject && app.options.projectId && app.options.projectId !== clientProject) {
      console.error('Billing: Firebase Admin project differs from NEXT_PUBLIC_PROJECT_ID.');
      return 'project_mismatch';
    }
    const snapshot = await withTimeout(
      db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).get(),
      8000,
    );
    return normalizeAppSettings(snapshot.data()).billingEnabled ? 'enabled' : 'disabled';
  } catch (error) {
    console.error('Unable to verify billing settings:', error);
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const message = error instanceof Error ? error.message : '';
    if (['7', '16', 'app/invalid-credential'].includes(code) || /credential|project id|permission denied/i.test(message))
      return 'firebase_access';
    return 'unavailable';
  }
}

export async function billingEnabled(): Promise<boolean> {
  return (await billingStatus()) === 'enabled';
}

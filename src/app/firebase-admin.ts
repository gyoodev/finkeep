import admin from "firebase-admin";
import { getApps, getApp } from "firebase-admin/app";
import { getFirestore } from 'firebase-admin/firestore';
import { normalizePrivateKey, parseServiceAccount } from '@/lib/firebase-service-account';
import { checkoutStore } from '@/lib/checkout-store';

function env(name: string) {
  const value = process.env[name]?.trim();
  if (!value) return undefined;
  return value.replace(/^['"]|['"]$/g, '');
}

function privateKey(value: string | undefined) {
  const key = env('FIREBASE_ADMIN_PRIVATE_KEY') || env('FIREBASE_PRIVATE_KEY') || value?.trim();
  return key ? normalizePrivateKey(key) : undefined;
}

function configProjectId() {
  const raw = process.env.FIREBASE_CONFIG;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as { projectId?: unknown };
    return typeof parsed.projectId === 'string' && parsed.projectId.trim()
      ? parsed.projectId.trim()
      : undefined;
  } catch {
    return undefined;
  }
}

function getServiceAccount(projectId?: string): admin.ServiceAccount | null {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT?.trim() ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT?.trim();
  if (json) return parseServiceAccount(json, projectId);

  // Service-account keys need project_id, client_email and private_key; the
  // remaining fields in downloaded JSON files are metadata and optional here.
  const clientEmail = env('FIREBASE_ADMIN_CLIENT_EMAIL') || env('FIREBASE_CLIENT_EMAIL');
  const key = privateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);
  const id = env('FIREBASE_ADMIN_PROJECT_ID') || projectId;
  if (!clientEmail || !key || !id) return null;
  return { projectId: id, clientEmail, privateKey: key };
}

const projectId =
  env('FIREBASE_ADMIN_PROJECT_ID') ||
  process.env.NEXT_PUBLIC_PROJECT_ID?.trim() ||
  env('GOOGLE_CLOUD_PROJECT') ||
  env('GCLOUD_PROJECT') ||
  configProjectId();

let credentialError = false;
let app: ReturnType<typeof getApp>;
try {
  if (getApps().length) {
    app = getApp();
  } else {
    const serviceAccount = getServiceAccount(projectId);
    const targetProject = projectId || serviceAccount?.projectId;
    const options: admin.AppOptions = targetProject ? { projectId: targetProject } : {};
    if (serviceAccount) options.credential = admin.credential.cert(serviceAccount);
    app = admin.initializeApp(options);
  }
} catch {
  // JSON parsing errors can contain fragments of a private key.
  credentialError = true;
  console.error('Firebase Admin initialization failed. Check the service account JSON and private key.');
  if (getApps().length) {
    app = getApp();
  } else {
    // Keep token verification working with the project ID even if a malformed
    // service-account key could not be parsed. Firestore calls will surface
    // their own credential error if one is required.
    app = admin.initializeApp(projectId ? { projectId } : {});
  }
}

const db = getFirestore(app);

export function checkoutDatabase() {
  return process.env.FIRESTORE_EMULATOR_HOST ? db : checkoutStore(app);
}

export function initializeFirebase() {
    return { app, db, credentialError };
}

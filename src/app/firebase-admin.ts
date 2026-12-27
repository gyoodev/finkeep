import admin from "firebase-admin";
import { getApps, getApp } from "firebase-admin/app";
import { initializeFirestore } from 'firebase-admin/firestore';

function env(name: string) {
  const value = process.env[name]?.trim();
  if (!value) return undefined;
  return value.replace(/^['"]|['"]$/g, '');
}

function privateKey(value: string | undefined) {
  const key = env('FIREBASE_ADMIN_PRIVATE_KEY') || value?.trim();
  return key ? key.replace(/\\n/g, '\n') : undefined;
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
  const json = env('FIREBASE_SERVICE_ACCOUNT');
  if (json) {
    try {
      const parsed = JSON.parse(json) as Record<string, unknown>;
      const email = parsed.client_email ?? parsed.clientEmail;
      const key = parsed.private_key ?? parsed.privateKey;
      const id = parsed.project_id ?? parsed.projectId ?? projectId;
      if (typeof email === 'string' && typeof key === 'string' && typeof id === 'string')
        return {
          projectId: id,
          clientEmail: email,
          privateKey: key.replace(/\\n/g, '\n'),
        };
    } catch (error) {
      console.error('Firebase Admin: FIREBASE_SERVICE_ACCOUNT is not valid JSON.', error);
    }
  }

  // Service-account keys need project_id, client_email and private_key; the
  // remaining fields in downloaded JSON files are metadata and optional here.
  const clientEmail = env('FIREBASE_ADMIN_CLIENT_EMAIL');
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

const serviceAccount = getServiceAccount(projectId);

let app: ReturnType<typeof getApp>;
try {
  if (getApps().length) {
    app = getApp();
  } else {
    const options: admin.AppOptions = {};
    if (projectId) options.projectId = projectId;
    if (serviceAccount) options.credential = admin.credential.cert(serviceAccount);
    app = admin.initializeApp(options);
  }
} catch (error) {
  console.error("Firebase Admin SDK Initialization Error:", error);
  if (getApps().length) {
    app = getApp();
  } else {
    // Keep token verification working with the project ID even if a malformed
    // service-account key could not be parsed. Firestore calls will surface
    // their own credential error if one is required.
    app = admin.initializeApp(projectId ? { projectId } : {});
  }
}

// Use HTTPS for serverless cold starts and hosts without gRPC connectivity.
const db = initializeFirestore(app, { preferRest: true });

export function initializeFirebase() {
    return { app, db };
}

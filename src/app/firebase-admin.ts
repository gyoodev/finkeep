import admin from "firebase-admin";
import { getApps, getApp } from "firebase-admin/app";
import { getFirestore } from 'firebase-admin/firestore';

function getServiceAccount() {
    const serviceAccount = {
      type: process.env.FIREBASE_ADMIN_TYPE,
      project_id: process.env.FIREBASE_ADMIN_PROJECT_ID,
      private_key_id: process.env.FIREBASE_ADMIN_PRIVATE_KEY_ID,
      private_key: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      client_email: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      client_id: process.env.FIREBASE_ADMIN_CLIENT_ID,
      auth_uri: process.env.FIREBASE_ADMIN_AUTH_URI,
      token_uri: process.env.FIREBASE_ADMIN_TOKEN_URI,
      auth_provider_x509_cert_url: process.env.FIREBASE_ADMIN_AUTH_PROVIDER_X509_CERT_URL,
      client_x509_cert_url: process.env.FIREBASE_ADMIN_CLIENT_X509_CERT_URL,
      universe_domain: process.env.FIREBASE_ADMIN_UNIVERSE_DOMAIN,
    };

    // Basic validation
    for (const [key, value] of Object.entries(serviceAccount)) {
        if (value === undefined && key !== 'universe_domain') { // universe_domain is optional
            // console.warn(`Firebase Admin SDK: Environment variable for '${key}' is not set.`);
            // This is expected in some environments (like client-side), so we don't throw.
            return null;
        }
    }
    return serviceAccount as admin.ServiceAccount;
}

const serviceAccount = getServiceAccount();

const firebaseAdminConfig = serviceAccount 
    ? { credential: admin.credential.cert(serviceAccount) }
    : {};

let app: ReturnType<typeof getApp>;
try {
    app = !getApps().length ? admin.initializeApp(firebaseAdminConfig) : getApp();
} catch (e) {
    console.error("Firebase Admin SDK Initialization Error:", e);
    // In a serverless environment, sometimes re-initialization can be an issue.
    // If it's already initialized, just get the app.
    if (getApps().length) {
        app = getApp();
    } else {
        // If it fails and there's no app, we re-throw or handle as critical.
        // For now, let's assume getApp() will work if initialization fails due to "already exists".
        throw new Error("Could not initialize Firebase Admin SDK.");
    }
}

const db = getFirestore(app);

export function initializeFirebase() {
    return { app, db };
}

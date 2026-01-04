import admin from "firebase-admin";
import { getApps, getApp } from "firebase-admin/app";
import { getFirestore } from 'firebase-admin/firestore';

const serviceAccount = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_KEY;

if (!serviceAccount) {
    throw new Error('The FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set. It is required for server-side actions.');
}

const firebaseAdminConfig = {
    credential: admin.credential.cert(JSON.parse(serviceAccount)),
};

const app = !getApps().length ? admin.initializeApp(firebaseAdminConfig) : getApp();
const db = getFirestore(app);

export function initializeFirebase() {
    return { app, db };
}

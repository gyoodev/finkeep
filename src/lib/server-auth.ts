import { getAuth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { initializeFirebase } from '@/app/firebase-admin';

export type BearerAuthResult =
  | { ok: true; uid: string; email?: string; anonymous?: boolean }
  | { ok: false; status: number; error: string };

function errorDetails(error: unknown) {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);
  return { code, message };
}

export async function verifyBearerRequest(request: Request): Promise<BearerAuthResult> {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') || '');
  const token = match?.[1]?.trim();
  if (!token) return { ok: false, status: 401, error: 'Please sign in again.' };

  try {
    const { app } = initializeFirebase();
    const decoded = await getAuth(app).verifyIdToken(token);
    return { ok: true, uid: decoded.uid, email: decoded.email, anonymous: decoded.firebase?.sign_in_provider === 'anonymous' };
  } catch (error) {
    const { code, message } = errorDetails(error);
    console.error('FinKeep API authentication failed:', code || 'unknown', message);
    if (code === 'app/invalid-credential' || /determine project ID/i.test(message)) {
      return {
        ok: false,
        status: 500,
        error: 'Server authentication is not configured. Set the Firebase Admin credentials for this project.',
      };
    }
    if (/incorrect "aud"|incorrect "iss"/i.test(message)) {
      return {
        ok: false,
        status: 500,
        error: 'The server Firebase project does not match this app. Check FIREBASE_ADMIN_PROJECT_ID.',
      };
    }
    if (code === 'auth/id-token-expired' || code === 'auth/id-token-revoked') {
      return { ok: false, status: 401, error: 'Your session expired. Please sign in again.' };
    }
    return {
      ok: false,
      status: 401,
      error: 'Your session could not be verified. Please sign in again.',
    };
  }
}

/** Verify the caller is signed in AND has an administrator profile. */
export async function verifyAdminRequest(request: Request): Promise<BearerAuthResult> {
  const identity = await verifyBearerRequest(request);
  if (!identity.ok) return identity;
  try {
    const { db } = initializeFirebase();
    const profile = await db.collection('users').doc(identity.uid).get();
    if (!profile.exists || profile.data()?.role !== 'admin')
      return { ok: false, status: 403, error: 'Admin access required.' };
    return identity;
  } catch (error) {
    console.error('FinKeep admin verification failed:', errorDetails(error).message);
    return { ok: false, status: 500, error: 'Admin access could not be verified.' };
  }
}

import { getAuth } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';

export async function authenticatedFetch(path: string, options: RequestInit = {}, session?: { uid: string; refresh: boolean }) {
  const auth = getAuth();
  if (!auth.currentUser) {
    try {
      await auth.authStateReady();
    } catch {
      /* Fall through to the signed-out error below. */
    }
  }
  const user = auth.currentUser;
  if (!user || (session && (user.uid !== session.uid || user.isAnonymous))) throw new Error('Please sign in again.');
  let token: string;
  try {
    token = await user.getIdToken(session?.refresh);
  } catch {
    throw new Error('Could not refresh your sign-in. Please sign in again.');
  }
  if (session && auth.currentUser?.uid !== session.uid) throw new Error('Account changed. Please reopen checkout.');
  const base = process.env.NEXT_PUBLIC_API_ORIGIN?.replace(/\/$/, '') || '';
  if (base && !base.startsWith('https://')) throw new Error('Configure an HTTPS API origin.');
  if (Capacitor.isNativePlatform() && !base)
    throw new Error('The FinKeep service is not configured for this app build.');
  return fetch(base + path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  });
}

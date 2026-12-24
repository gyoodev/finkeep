import { getAuth } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';

export async function authenticatedFetch(path: string, options: RequestInit) {
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) throw new Error('Please sign in again.');
  const base = process.env.NEXT_PUBLIC_API_ORIGIN?.replace(/\/$/, '') || '';
  if (base && !base.startsWith('https://')) throw new Error('Configure an HTTPS API origin.');
  if (Capacitor.isNativePlatform() && !base)
    throw new Error('The FinKeep service is not configured for this app build.');
  return fetch(base + path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  });
}

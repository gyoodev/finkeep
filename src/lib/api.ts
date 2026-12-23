import { getAuth } from 'firebase/auth';

export async function authenticatedFetch(path: string, options: RequestInit) {
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) throw new Error('Please sign in again.');
  const base = process.env.NEXT_PUBLIC_API_ORIGIN || '';
  if (base && !base.startsWith('https://')) throw new Error('Configure an HTTPS API origin.');
  return fetch(base + path, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  });
}

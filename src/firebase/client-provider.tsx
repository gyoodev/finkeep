'use client';

import React, { type ReactNode, useState, useEffect } from 'react';
import { FirebaseProvider } from '@/firebase/provider';
import { initializeApp, getApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';
import { usePathname } from 'next/navigation';

interface FirebaseClientProviderProps {
  children: ReactNode;
}

interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  firestore: Firestore;
}
let cached: FirebaseServices | undefined;

export function FirebaseClientProvider({ children }: FirebaseClientProviderProps) {
  const path = usePathname();
  const [firebaseServices, setFirebaseServices] = useState<FirebaseServices | null>(null);

  useEffect(() => {
    // Ensure this code runs only in the browser
    if (typeof window !== 'undefined') {
      if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return;
      if (cached) return setFirebaseServices(cached);
      const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
      const auth = getAuth(app);
      const firestore = localStorage.getItem('trusted-device')
        ? initializeFirestore(app, {
            localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
          })
        : getFirestore(app);
      cached = { app, auth, firestore };
      setFirebaseServices(cached);
    }
  }, []); // Empty dependency array ensures this runs only once on mount

  if (!firebaseServices && ['/', '/pricing', '/faq'].includes(path)) return children;
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    return (
      <main className="panel m-8">
        <h1>Finish setting up FinKeep</h1>
        <p>Configure Firebase in .env.local using the README, then restart the app.</p>
      </main>
    );
  }
  if (!firebaseServices) {
    // Render nothing on the server and during the initial client-side render
    // until Firebase is initialized.
    return null;
  }

  return (
    <FirebaseProvider
      firebaseApp={firebaseServices.app}
      auth={firebaseServices.auth}
      firestore={firebaseServices.firestore}
    >
      {children}
    </FirebaseProvider>
  );
}

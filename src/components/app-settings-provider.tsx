'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { FirebaseContext } from '@/firebase/provider';
import {
  defaultAppSettings,
  normalizeAppSettings,
  SETTINGS_COLLECTION,
  SETTINGS_DOC_ID,
  type AppSettings,
} from '@/lib/app-settings';

type AppSettingsContextValue = {
  settings: AppSettings;
  isLoading: boolean;
};

const AppSettingsContext = createContext<AppSettingsContextValue>({
  settings: defaultAppSettings(),
  isLoading: true,
});

export function AppSettingsProvider({
  children,
  initialSettings,
}: {
  children: ReactNode;
  initialSettings?: AppSettings;
}) {
  const firebase = useContext(FirebaseContext);
  const firestore = firebase?.firestore ?? null;
  const [settings, setSettings] = useState<AppSettings>(() =>
    initialSettings ? normalizeAppSettings(initialSettings) : defaultAppSettings(),
  );
  const [isLoading, setIsLoading] = useState(!initialSettings);

  useEffect(() => {
    if (!firestore) {
      setIsLoading(false);
      return;
    }
    const unsubscribe = onSnapshot(
      doc(firestore, SETTINGS_COLLECTION, SETTINGS_DOC_ID),
      (snapshot) => {
        setSettings(
          normalizeAppSettings(snapshot.exists() ? snapshot.data() : initialSettings),
        );
        setIsLoading(false);
      },
      () => setIsLoading(false),
    );
    return unsubscribe;
  }, [firestore, initialSettings]);

  const value = useMemo(() => ({ settings, isLoading }), [settings, isLoading]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings(): AppSettingsContextValue {
  return useContext(AppSettingsContext);
}

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Give Android's hardware back button normal in-app navigation instead of immediately closing the app. */
export function NativeNavigation() {
  const router = useRouter();
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | undefined;
    void App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack || window.history.length > 1) router.back();
      else void App.exitApp();
    }).then((listener) => {
      if (disposed) void listener.remove();
      else handle = listener;
    });
    return () => {
      disposed = true;
      if (handle) void handle.remove();
    };
  }, [router]);
  return null;
}

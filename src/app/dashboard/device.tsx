'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { useFirebase } from '@/firebase';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { useWorkspace } from './workspace';
import { toast } from '@/hooks/use-toast';

const native = Capacitor.isNativePlatform();
async function authenticate() {
  try {
    if (!(await BiometricAuth.checkBiometry()).isAvailable) throw Error();
    await BiometricAuth.authenticate({ reason: 'Unlock FinKeep' });
    return true;
  } catch {
    toast({ title: 'Biometric authentication unavailable or cancelled' });
    return false;
  }
}

export function DeviceLock({ children }: { children: ReactNode }) {
  const { user, auth } = useFirebase();
  const router = useRouter();
  const key = `lock-${user?.uid}`;
  const [locked, lock] = useState(() => native && !!localStorage.getItem(key));
  useEffect(() => {
    if (!native) return;
    const handle = App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive && localStorage.getItem(key)) lock(true);
    });
    return () => {
      void handle.then((h) => h.remove());
    };
  }, [key]);
  if (locked)
    return (
      <main className="panel m-6 text-center">
        <h1>FinKeep is locked</h1>
        <Button
          onClick={async () => {
            if (await authenticate()) lock(false);
          }}
        >
          Unlock
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            try {
              await auth.signOut();
            } finally {
              router.replace('/login');
              router.refresh();
            }
          }}
        >
          Sign out
        </Button>
      </main>
    );
  return children;
}

export function DeviceSettings() {
  const { uid } = useWorkspace();
  const { firestore } = useFirebase();
  const key = `lock-${uid}`;
  const [locked, lock] = useState(!!localStorage.getItem(key));
  const [enabled, enable] = useState(!!localStorage.getItem(`alerts-${uid}`));
  async function toggle() {
    try {
      if (native) {
        if (!enabled && (await LocalNotifications.requestPermissions()).display !== 'granted') throw Error();
        if (enabled) await LocalNotifications.cancel(await LocalNotifications.getPending());
        if (Capacitor.getPlatform() === 'android' && process.env.NEXT_PUBLIC_ANDROID_PUSH === 'true') {
          const target = doc(firestore, 'devices', uid);
          if (enabled) {
            await deleteDoc(target);
            await PushNotifications.unregister();
          } else {
            const listener = await PushNotifications.addListener('registration', async ({ value }) => {
              await listener.remove();
              await setDoc(target, { token: value });
            });
            await PushNotifications.register();
          }
        }
      } else if (
        !enabled &&
        (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
      )
        throw Error();
      if (enabled) localStorage.removeItem(`alerts-${uid}`);
      else localStorage.setItem(`alerts-${uid}`, '1');
      enable(!enabled);
      window.dispatchEvent(new Event('alertsChanged'));
    } catch {
      toast({ title: 'Notifications unavailable. Check permissions and device configuration.' });
    }
  }
  return (
    <section className="panel mt-4">
      <h2>Device settings</h2>
      <label className="block text-sm">
        <input
          type="checkbox"
          defaultChecked={!!localStorage.getItem('trusted-device')}
          onChange={(event) => {
            if (event.target.checked) localStorage.setItem('trusted-device', '1');
            else localStorage.removeItem('trusted-device');
          }}
        />{' '}
        Keep offline data on this trusted device
      </label>
      <p className="hint">
        Applies after restarting all tabs. Financial data can remain on disk after logout. Clear site data to
        erase it after all changes sync.
      </p>
      <label className="block text-sm">
        <input
          type="checkbox"
          defaultChecked={!!localStorage.getItem(`weekly-${uid}`)}
          onChange={(event) => {
            if (event.target.checked) localStorage.setItem(`weekly-${uid}`, '1');
            else localStorage.removeItem(`weekly-${uid}`);
          }}
        />{' '}
        Weekly AI insights
      </label>
      <p className="hint">
        Once per week when opening the dashboard, send seven-day totals and categories to Google AI. The
        summary is stored in your account and uses one AI request.
      </p>
      {native && (
        <Button
          variant="outline"
          onClick={async () => {
            if (!(await authenticate())) return;
            if (locked) localStorage.removeItem(key);
            else localStorage.setItem(key, '1');
            lock(!locked);
          }}
        >
          {locked ? 'Disable' : 'Enable'} biometric lock
        </Button>
      )}
      <p className="hint">
        {native ? 'Schedule upcoming reminders on this device.' : 'Show notifications while FinKeep is open.'}
      </p>
      <Button variant="outline" onClick={toggle}>
        {enabled ? 'Disable' : 'Enable'} notifications
      </Button>
    </section>
  );
}

export function DeviceAlerts() {
  const { f, uid } = useWorkspace();
  const [revision, set] = useState(0);
  useEffect(() => {
    function refresh() {
      set((i) => i + 1);
    }
    window.addEventListener('alertsChanged', refresh);
    return () => window.removeEventListener('alertsChanged', refresh);
  }, []);
  const reminders = f.upcoming
    .slice(0, 40)
    .map((i) => i.date)
    .join(',');
  const alerts = f.alerts.join('|');
  useEffect(() => {
    if (!localStorage.getItem(`alerts-${uid}`)) return;
    async function schedule() {
      const body = 'Check your financial reminders in FinKeep.';
      if (native) {
        await LocalNotifications.cancel(await LocalNotifications.getPending());
        const notifications = [...new Set(reminders.split(',').filter(Boolean))]
          .map((date, i) => ({
            id: i + 1,
            title: 'FinKeep',
            body,
            schedule: { at: new Date(`${date}T09:00:00`) },
          }))
          .filter((o) => +o.schedule.at > Date.now());
        if (notifications.length) await LocalNotifications.schedule({ notifications });
      }
      const key = `last-alert-${uid}`;
      if (alerts && localStorage.getItem(key) !== f.today) {
        if (native)
          await LocalNotifications.schedule({ notifications: [{ id: 100, title: 'FinKeep', body }] });
        else if ('Notification' in window && Notification.permission === 'granted')
          new Notification('FinKeep', { body });
        localStorage.setItem(key, f.today);
      }
    }
    schedule().catch(() => toast({ title: 'Could not schedule reminders.' }));
  }, [uid, revision, alerts, reminders, f.today]);
  return null;
}

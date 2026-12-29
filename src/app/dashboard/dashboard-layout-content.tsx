'use client';
import { groups, MainNav, navigationAccess, PlanLock } from '@/components/main-nav';
import { UserNav } from '@/components/user-nav';
import { Logo } from '@/components/logo';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu, Shield } from 'lucide-react';
import { useFirebase, useUser, setDocumentNonBlocking } from '@/firebase';
import { AssistantWidget } from '@/components/assistant-widget';
import { useState, useEffect } from 'react';
import { doc, serverTimestamp, getDoc } from 'firebase/firestore';
import { useAdmin } from '@/hooks/use-admin';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useSearchParams, usePathname } from 'next/navigation';
import { useWorkspace } from './workspace';
import { Bell, Search, Moon, Sun, PanelLeft, Plus, Home, ArrowLeftRight, PiggyBank } from 'lucide-react';
import { Dialog, DialogTitle, DialogContent } from '@/components/ui/dialog';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled, requiredToolForHref } from '@/lib/app-settings';
import { EntrySheet } from './entry';
import { DeviceAlerts } from './device';

export function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const { firestore } = useFirebase();
  const { settings } = useAppSettings();
  const siteName = settings.siteName || 'FinKeep';
  const [isClient, setIsClient] = useState(false);
  const [menu, openMenu] = useState(false);
  const [collapsed, collapse] = useState(false);
  const [dark, setDark] = useState(false);
  const [modal, show] = useState('');
  const [search, find] = useState('');
  const { f, month, setMonth, data, edit, offline, plan } = useWorkspace();
  const view = useSearchParams().get('view') || 'accounts';
  const path = usePathname();
  const matches = (s: string) => s.toLowerCase().includes(search.trim().toLowerCase());
  useEffect(() => {
    setDark(localStorage.theme === 'dark');
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show('Search');
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  const { isAdmin, isLoading: isAdminLoading } = useAdmin();

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (isUserLoading || !user || !firestore) return;

    const sessionRef = doc(firestore, 'sessions', user.uid);

    const manageSession = async () => {
      const sessionDoc = await getDoc(sessionRef);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now

      if (!sessionDoc.exists()) {
        setDocumentNonBlocking(
          sessionRef,
          {
            userId: user.uid,
            isAnonymous: user.isAnonymous,
            createdAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
            expiresAt: expiresAt.toISOString(),
          },
          {},
        );
      } else {
        setDocumentNonBlocking(
          sessionRef,
          {
            lastSeenAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    };

    manageSession().catch(() => {
      /* The next heartbeat will retry after reconnect. */
    });

    const interval = setInterval(
      () => {
        setDocumentNonBlocking(
          sessionRef,
          {
            lastSeenAt: serverTimestamp(),
          },
          { merge: true },
        );
      },
      5 * 60 * 1000,
    ); // 5 minutes

    return () => clearInterval(interval);
  }, [user, isUserLoading, firestore]);

  return (
    <div className="workspace flex min-h-screen w-full flex-col">
      <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-card px-2 sm:px-5">
        {path !== '/dashboard/assistant' && <AssistantWidget />}
        <Sheet open={menu} onOpenChange={openMenu}>
          <SheetContent side="left" className="flex w-[min(90vw,21rem)] flex-col gap-0 p-0">
            <SheetHeader className="flex h-16 shrink-0 justify-center border-b px-5">
              <Link href="/" className="flex items-center gap-2 font-semibold">
                <Logo />
                <span className="font-bold">{siteName}</span>
              </Link>
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">
                Navigation menu with main application links
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1">
              <MainNav tier={plan} view={view} onNavigate={() => openMenu(false)} />
            </div>
          </SheetContent>
        </Sheet>

        <div className={`hidden md:flex items-center justify-between gap-3 ${collapsed ? '' : 'h-full w-[260px] border-r pr-3'}`}>
          <Link href="/dashboard" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <Logo />
            <span>{siteName}</span>
          </Link>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft size={18} />
          </Button>
        </div>

        <div className="flex items-center justify-end flex-1 min-w-0 gap-1 sm:gap-2">
          <button
            className="line text-sm text-muted-foreground rounded-xl p-2 hover:bg-muted"
            aria-label="Search"
            onClick={() => show('Search')}
          >
            <Search size={17} />
            <span className="hidden lg:block">Search · Ctrl K</span>
          </button>
          <input
            className="field max-w-44 !w-auto !px-1 !py-2"
            aria-label="Reporting month"
            type="month"
            min="1900-01"
            max="2100-12"
            value={month}
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid) setMonth(e.target.value);
            }}
          />
          <button
            className="p-2"
            aria-label="Toggle theme"
            onClick={() => {
              localStorage.theme = dark ? 'light' : 'dark';
              setDark(!dark);
            }}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="p-2 relative" aria-label="Notifications" onClick={() => show('Notifications')}>
            <Bell size={18} />
            {!!f.alerts.length && <i className="absolute right-1 top-1 bg-orange-500 rounded-full h-2 w-2" />}
          </button>
          {!isClient ? (
            <div className="flex items-center gap-4">
              <Skeleton className="h-8 w-28 rounded-md" />
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
          ) : (
            <>
              {isAdmin && (
                <Button asChild variant="outline" size="sm" className="hidden md:flex">
                  <Link href="/admin">
                    <Shield className="mr-2 h-4 w-4" />
                    Admin Panel
                  </Link>
                </Button>
              )}
              <UserNav />
            </>
          )}
        </div>
      </header>
      <div className="flex flex-1">
        {!collapsed && (
          <aside className="hidden border-r bg-card md:block md:w-[280px] sticky top-16 h-[calc(100dvh-4rem)] shrink-0">
            <MainNav tier={plan} view={view} />
          </aside>
        )}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1440px] pb-28">
            {offline && (
              <p role="status" className="panel mb-4">
                Offline · Keep this tab open to sync changes.
              </p>
            )}
            {children}
          </div>
        </main>
      </div>
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t grid text-xs pb-[env(safe-area-inset-bottom)]"
        style={{
          gridTemplateColumns: `repeat(${isToolEnabled(settings, 'budgets') ? 5 : 4}, minmax(0, 1fr))`,
        }}
      >
        {[
          [Home, 'Home', '/dashboard'],
          [ArrowLeftRight, 'Activity', '/dashboard/transactions'],
          [Plus, 'Add', ''],
          ...(isToolEnabled(settings, 'budgets')
            ? [[PiggyBank, 'Budgets', '/dashboard/budgets']]
            : []),
          [Menu, 'More', ''],
        ].map(([Icon, label, href]: any) => {
          const style = `flex flex-col items-center gap-1 py-3 ${path === href ? 'text-primary font-bold' : ''}`;
          return href ? (
            <Link key={label} href={href} className={style}>
              <Icon size={20} />
              {label}
            </Link>
          ) : (
            <button
              key={label}
              className={style}
              onClick={() => (label === 'Add' ? edit({}) : openMenu(true))}
            >
              <Icon
                className={label === 'Add' ? 'bg-primary text-primary-foreground rounded-full' : ''}
                size={20}
              />
              {label}
            </button>
          );
        })}
      </nav>
      <Dialog open={!!modal} onOpenChange={() => show('')}>
        <DialogContent className="max-h-[80vh] overflow-auto">
          <DialogTitle>{modal}</DialogTitle>
          {modal === 'Search' ? (
            <>
              <input
                className="field"
                placeholder="Find tools or transactions"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <div className="max-h-[50vh] overflow-y-auto">
              {Object.values(groups)
                .flat()
                .filter((i) => {
                  const tool = requiredToolForHref(i.href);
                  return matches(i.label) && (!tool || isToolEnabled(settings, tool));
                })
                .map((i) => {
                  const { href, required } = navigationAccess(i, plan);
                  return (
                  <Link className="flex items-center gap-2 py-2 hover:text-primary" key={i.href} onClick={() => show('')} href={href}>
                    {i.label} {required && <PlanLock required={required} />}
                  </Link>
                  );
                })}
              {search &&
                data.transactions
                  .filter((t) => matches(t.description + ' ' + t.category))
                  .slice(0, 10)
                  .map((t) => (
                    <button
                      key={t.id}
                      className="block text-left py-2"
                      onClick={() => {
                        show('');
                        edit(t);
                      }}
                    >
                      {t.description} · {t.date.slice(0, 10)}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              {f.alerts.length ? f.alerts.map((a, i) => <p key={i}>{a}</p>) : 'No alerts today.'}
              <Link className="text-primary" href="/dashboard/profile" onClick={() => show('')}>
                Notification settings →
              </Link>
            </>
          )}
        </DialogContent>
      </Dialog>
      <EntrySheet />
      <DeviceAlerts />
    </div>
  );
}

'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { PanelLeft, Search, Sun, Moon, ArrowUpRight, ShieldCheck, Inbox } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useFirebase } from '@/firebase';
import { MainNav, adminGroups } from '@/components/main-nav';
import { UserNav } from '@/components/user-nav';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetTitle, SheetContent, SheetDescription } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useAdmin } from '@/hooks/use-admin';
import { useAppSettings } from '@/components/app-settings-provider';

export function AdminLayoutContent({ children }: { children: ReactNode }) {
  const { user, firestore } = useFirebase();
  const { isAdmin, isLoading } = useAdmin();
  const [access, set] = useState<'checking' | 'offline' | 'allowed' | 'denied'>('checking');
  useEffect(() => {
    if (!user) return;
    // Never open the admin workspace from a cached role on a shared device.
    return onSnapshot(
      doc(firestore, 'users', user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        set(
          snap.metadata.fromCache || snap.metadata.hasPendingWrites
            ? 'offline'
            : snap.data()?.role === 'admin'
              ? 'allowed'
              : 'denied',
        );
      },
      () => set('denied'),
    );
  }, [firestore, user]);
  if (isLoading || access === 'checking')
    return <main className="panel m-6 animate-pulse">Verifying admin access…</main>;
  if (!isAdmin || access !== 'allowed')
    return (
      <main className="panel max-w-lg mx-auto mt-20">
        <h1>{access === 'offline' ? 'Connect to verify your role.' : 'Administrator access required'}</h1>
        <Link className="text-primary" href="/dashboard">
          Return to dashboard →
        </Link>
      </main>
    );
  return <AdminFrame>{children}</AdminFrame>;
}

function AdminFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [collapsed, toggle] = useState(false);
  const [menu, open] = useState(false);
  const [search, show] = useState(false);
  const [query, find] = useState('');
  const [dark, theme] = useState(() => localStorage.theme === 'dark');
  const { settings } = useAppSettings();
  const siteName = settings.siteName || 'FinKeep';
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  const options = Object.values(adminGroups).flat();
  const links = options.filter((i) =>
    `${i.label} ${i.href}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="workspace min-h-screen">
      <header className="sticky top-0 z-30 bg-card border-b flex items-center h-16 px-3 md:px-5 gap-2">
        <Button
          size="icon"
          variant="ghost"
          aria-label="Toggle navigation"
          onClick={() => (matchMedia('(min-width:768px)').matches ? toggle(!collapsed) : open(true))}
        >
          <PanelLeft size={18} />
        </Button>
        <Link href="/admin" className="flex items-center gap-2 font-bold tracking-tight">
          <Logo />
          <span className="hidden sm:inline">{siteName}</span>
          <span className="text-xs px-2 py-1 bg-accent text-primary rounded-lg">Admin</span>
        </Link>
        <span className="hidden lg:block pl-5 text-muted-foreground text-sm">
          /　{options.find((i) => i.href === path)?.label}
        </span>
        <button
          aria-label="Find admin tools"
          className="ml-auto flex gap-2 items-center text-sm text-muted-foreground hover:text-primary p-2"
          onClick={() => show(true)}
        >
          <Search size={17} />
          <span className="hidden md:block">Find tools　⌘ / Ctrl K</span>
        </button>
        <Button size="icon" variant="ghost" asChild>
          <Link href="/admin/messages" aria-label="Open inbox">
            <Inbox size={18} />
          </Link>
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Switch theme"
          onClick={() => {
            localStorage.theme = dark ? 'light' : 'dark';
            theme(!dark);
          }}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
        <UserNav />
      </header>
      <Sheet open={menu} onOpenChange={open}>
        <SheetContent side="left" className="p-0 overflow-y-auto">
          <SheetTitle className="flex items-center gap-2 p-5">
            <ShieldCheck size={18} /> Administration
          </SheetTitle>
          <SheetDescription className="sr-only">Navigate admin tools</SheetDescription>
          <MainNav onNavigate={() => open(false)} />
        </SheetContent>
      </Sheet>
      <Dialog open={search} onOpenChange={show}>
        <DialogContent className="max-h-[80dvh] overflow-auto">
          <DialogTitle>Find admin tools</DialogTitle>
          <DialogDescription>Jump to a section or search user profiles.</DialogDescription>
          <input
            className="field"
            placeholder="Tool, user name or email"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
          {query.trim() && (
            <Link
              className="text-primary"
              href={`/admin/users?q=${encodeURIComponent(query.trim())}`}
              onClick={() => show(false)}
            >
              Search users for “{query}” →
            </Link>
          )}
          {links.map((i) => (
            <Link className="line hover:text-primary" key={i.href} onClick={() => show(false)} href={i.href}>
              <span className="flex gap-2 items-center">
                <i.icon className="h-4 w-4" />
                {i.label}
              </span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </DialogContent>
      </Dialog>
      <div className="flex">
        {!collapsed && (
          <aside className="hidden md:block bg-card border-r shrink-0 w-56 sticky top-16 h-[calc(100dvh-4rem)] overflow-auto">
            <MainNav />
          </aside>
        )}
        <main className="flex-1 min-w-0 p-4 md:p-6 xl:p-8">
          <div className="max-w-[1440px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { Logo } from './logo';
import type { ReactNode } from 'react';
import { useAppSettings } from '@/components/app-settings-provider';

export function PublicShell({ children }: { children: ReactNode }) {
  const { settings } = useAppSettings();
  const siteName = settings.siteName || 'FinKeep';
  return (
    <div className="workspace min-h-screen bg-gradient-to-b from-accent via-background to-background">
      <header className="line mx-auto max-w-6xl px-4 py-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <Logo />
          {siteName}
        </Link>
        <nav className="flex items-center gap-3 sm:gap-6 font-medium text-sm">
          <Link href="/pricing">Pricing</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/login" className="rounded-full bg-primary text-primary-foreground px-4 py-2">
            Log in
          </Link>
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
      <footer className="max-w-5xl mx-auto flex flex-wrap gap-5 p-5 text-sm text-muted-foreground">
        <Link className="mr-auto" href="/">
          {siteName}
        </Link>
        <Link href="/#contact">Contact</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </footer>
    </div>
  );
}

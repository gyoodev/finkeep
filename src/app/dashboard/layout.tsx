'use client';
import { MainNav } from '@/components/main-nav';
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
import { DataProvider } from '@/context/data-context';
import { AssetPriceProvider } from '@/context/asset-price-context';
import { useAdmin } from '@/hooks/use-admin';
import Link from 'next/link';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isUserLoading } = useUser();
  const { firestore } = useFirebase();
  const [isClient, setIsClient] = useState(false);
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
          {}
        );
      } else {
        setDocumentNonBlocking(
          sessionRef,
          {
            lastSeenAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    };

    manageSession();

    const interval = setInterval(() => {
      setDocumentNonBlocking(
        sessionRef,
        {
          lastSeenAt: serverTimestamp(),
        },
        { merge: true }
      );
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(interval);
  }, [user, isUserLoading, firestore]);

  return (
    <AssetPriceProvider>
      <DataProvider>
        <div className="flex min-h-screen w-full flex-col">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm sm:h-16 sm:px-6">
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="shrink-0 md:hidden"
                >
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle navigation menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex flex-col p-0">
                <SheetHeader className="flex h-14 items-center border-b px-4 lg:h-16 lg:px-6">
                  <Link
                    href="/"
                    className="flex items-center gap-2 font-semibold"
                  >
                    <Logo />
                    <span className="font-bold">FinKeep</span>
                  </Link>
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <SheetDescription className="sr-only">
                    Navigation menu with main application links
                  </SheetDescription>
                </SheetHeader>
                <MainNav />
              </SheetContent>
            </Sheet>

            <div className="hidden md:flex h-14 items-center px-4 lg:h-16 lg:px-6">
              <Link
                href="/"
                className="flex items-center gap-2 font-semibold"
              >
                <Logo />
                <span className="font-bold">FinKeep</span>
              </Link>
            </div>

            <div className="flex items-center justify-end w-full gap-4">
              {isClient && !isUserLoading && !isAdminLoading && isAdmin && (
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin">
                    <Shield className="mr-2 h-4 w-4" />
                    Admin Panel
                  </Link>
                </Button>
              )}
              {isClient && <UserNav />}
            </div>
          </header>
          <div className="flex flex-1">
            <aside className="hidden border-r bg-muted/40 md:flex md:flex-col md:w-64">
              <MainNav />
            </aside>
            <main className="flex-1 p-4 sm:p-6">{children}</main>
          </div>
          <AssistantWidget />
        </div>
      </DataProvider>
    </AssetPriceProvider>
  );
}

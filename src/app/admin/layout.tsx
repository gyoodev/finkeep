'use client';
import { MainNav } from '@/components/main-nav';
import { UserNav } from '@/components/user-nav';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useUser } from '@/firebase';
import { AssistantWidget } from '@/components/assistant-widget';
import { useState, useEffect } from 'react';
import { useAdmin } from '@/hooks/use-admin';
import { useRouter } from 'next/navigation';
import { DataProvider, AssetPriceProvider } from '@/context/';
import Link from 'next/link';

function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const { isAdmin, isLoading } = useAdmin();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (isClient && !isLoading && !isAdmin) {
      router.push('/dashboard');
    }
  }, [isAdmin, isLoading, router, isClient]);


  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="sticky top-0 flex h-14 items-center gap-4 border-b bg-background px-4 md:px-6 z-50">
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="shrink-0 md:hidden">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Toggle navigation menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex flex-col">
             <div className="flex h-14 items-center border-b px-4 lg:h-16 lg:px-6">
                <Link href="/" className="flex items-center gap-2 font-semibold">
                <Logo />
                <span className="font-bold">FinKeep</span>
                </Link>
            </div>
            <div onClick={() => setIsSheetOpen(false)}>
                <MainNav />
            </div>
          </SheetContent>
        </Sheet>
        <div className="flex justify-end items-center w-full">
            <UserNav />
        </div>
      </header>
       <div className="flex flex-1">
         <aside className="hidden border-r bg-muted/40 md:flex md:flex-col md:w-64">
            <div className="flex h-14 items-center border-b px-4 lg:h-16 lg:px-6">
                <Link href="/admin" className="flex items-center gap-2 font-semibold">
                <Logo />
                <span className="font-bold">FinKeep Admin</span>
                </Link>
            </div>
           <MainNav />
        </aside>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
      <AssistantWidget />
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AssetPriceProvider>
      <DataProvider>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </DataProvider>
    </AssetPriceProvider>
  );
}

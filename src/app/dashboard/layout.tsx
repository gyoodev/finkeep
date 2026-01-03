
'use client';
import { MainNav } from '@/components/main-nav';
import { UserNav } from '@/components/user-nav';
import { Logo } from '@/components/logo';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar';
import { MOCK_USER } from '@/lib/data';
import { Separator } from '@/components/ui/separator';
import { useFirebase, useUser, setDocumentNonBlocking } from '@/firebase';
import { AssistantWidget } from '@/components/assistant-widget';
import { useState, useEffect } from 'react';
import { doc, serverTimestamp, getDoc } from 'firebase/firestore';
import { DataProvider } from '@/context/data-context';
import { AssetPriceProvider } from '@/context/asset-price-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isUserLoading } = useUser();
  const { firestore } = useFirebase();
  const [isClient, setIsClient] = useState(false);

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
             // Create new session
            setDocumentNonBlocking(sessionRef, {
                userId: user.uid,
                isAnonymous: user.isAnonymous,
                createdAt: serverTimestamp(),
                lastSeenAt: serverTimestamp(),
                expiresAt: expiresAt.toISOString(),
            }, {});
        } else {
            // Update existing session
            setDocumentNonBlocking(sessionRef, {
                lastSeenAt: serverTimestamp(),
            }, { merge: true });
        }
    };

    manageSession();
    
    // Set an interval to update the session every 5 minutes
    const interval = setInterval(() => {
        setDocumentNonBlocking(sessionRef, {
            lastSeenAt: serverTimestamp(),
        }, { merge: true });
    }, 5 * 60 * 1000); // 5 minutes

    return () => clearInterval(interval);

  }, [user, isUserLoading, firestore]);

  const displayName = user?.displayName || MOCK_USER.name;
  const displayEmail = user?.email || MOCK_USER.email;
  const displayImageUrl = user?.photoURL || MOCK_USER.imageUrl;

  return (
    <SidebarProvider>
      <Sidebar variant="inset" collapsible="icon">
        <SidebarHeader className="items-center justify-center p-4">
            <div className="flex items-center gap-2 group-data-[collapsible=icon]:hidden">
                <Logo />
                <h1 className="text-xl font-bold tracking-tight">FinKeep</h1>
            </div>
            <div className="hidden items-center gap-2 group-data-[collapsible=icon]:flex">
                <Logo />
            </div>
        </SidebarHeader>
        <Separator />
        <SidebarContent>
            <MainNav />
        </SidebarContent>
        <Separator />
        <SidebarFooter className="p-4 flex-row items-center">
            {isClient && <UserNav />}
        </SidebarFooter>
      </Sidebar>
       <AssetPriceProvider>
        <DataProvider>
            <SidebarInset>
                <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm sm:h-16 sm:px-6">
                    <SidebarTrigger className="md:hidden" />
                    {/* We can add breadcrumbs or page title here later */}
                </header>
                <main className="flex-1 p-4 sm:p-6">{children}</main>
            </SidebarInset>
            <AssistantWidget />
        </DataProvider>
      </AssetPriceProvider>
    </SidebarProvider>
  );
}

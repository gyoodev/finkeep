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
import { useFirebase, useUser } from '@/firebase';
import { AssistantWidget } from '@/components/assistant-widget';
import { useState, useEffect } from 'react';
import { useAdmin } from '@/hooks/use-admin';
import { useRouter } from 'next/navigation';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useUser();
  const { isAdmin, isLoading } = useAdmin();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      router.push('/dashboard');
    }
  }, [isAdmin, isLoading, router]);

  const displayName = user?.displayName || MOCK_USER.name;
  const displayEmail = user?.email || MOCK_USER.email;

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
          <div className="flex items-center gap-3">
            {isClient && <UserNav />}
            <div className="flex flex-col group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-medium leading-none">{displayName}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {displayEmail}
              </p>
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background/80 px-4 backdrop-blur-sm sm:h-16 sm:px-6">
          <SidebarTrigger className="md:hidden" />
          <div className="font-semibold">Admin Panel</div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
        <AssistantWidget />
      </SidebarInset>
    </SidebarProvider>
  );
}

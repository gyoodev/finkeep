
'use client';
import { useLiveDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from '@/components/logo';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function LegalContentPage({ pageId, content }: { pageId: string, content?: ReactNode }) {
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();

  const contentRef = useMemoFirebase(() => {
    if (!firestore || pageId === 'faq') return null; // Don't fetch for FAQ page as it has its own logic
    return doc(firestore, 'legalContent', pageId);
  }, [firestore, pageId]);

  const { data, isLoading } = useLiveDoc<LegalContent>(contentRef);
  
  const Header = () => (
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-center p-4">
        <div className="flex items-center justify-between w-full max-w-6xl px-6 py-2 bg-card/80 backdrop-blur-sm rounded-full border border-border/50 shadow-lg">
          <Link href="/" className="flex items-center gap-2">
            <Logo />
            <h1 className="text-xl font-bold tracking-tight">FinKeep</h1>
          </Link>
          <div className="flex items-center gap-2">
            {isUserLoading ? (
              <Skeleton className="h-10 w-44 rounded-full" />
            ) : user ? (
              <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full">
                  <Link href="/signup">Sign Up</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
  );

  const Footer = () => (
      <footer className="border-t">
        <div className="container mx-auto py-8 px-4 md:px-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} FinKeep. All rights reserved.
            </p>
            <div className="flex gap-4 text-sm">
                <Link href="/terms" className="text-muted-foreground hover:text-primary">Terms of Use</Link>
                <Link href="/privacy" className="text-muted-foreground hover:text-primary">Privacy Policy</Link>
                <Link href="/faq" className="text-muted-foreground hover:text-primary">FAQ</Link>
            </div>
        </div>
      </footer>
  );

  const renderContent = () => {
    if (content) return content; // Render custom content if provided (for FAQ page)

    return (
        <div className="container mx-auto max-w-4xl">
            <Card className="bg-card/60 backdrop-blur-lg border-white/20">
                <CardHeader>
                    {isLoading ? (
                        <Skeleton className="h-12 w-1/2" />
                    ) : (
                        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{data?.title}</h1>
                    )}
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                         <div className="space-y-4">
                            <Skeleton className="h-6 w-full" />
                            <Skeleton className="h-6 w-full" />
                            <Skeleton className="h-6 w-5/6" />
                            <Skeleton className="h-6 w-full mt-4" />
                            <Skeleton className="h-6 w-2/3" />
                        </div>
                    ) : !data ? (
                        <Alert>
                            <FileText className="h-4 w-4" />
                            <AlertTitle>Content Not Available</AlertTitle>
                            <AlertDescription>
                            The content for this page has not been added yet. Please check back later.
                            </AlertDescription>
                        </Alert>
                    ) : (
                         <article className="prose dark:prose-invert max-w-none">
                            <ReactMarkdown
                                components={{
                                    h2: ({node, ...props}) => <h2 className="text-2xl font-bold mt-8 mb-4" {...props} />,
                                    p: ({node, ...props}) => <p className="leading-7" {...props} />,
                                    ul: ({node, ...props}) => <ul className="list-disc pl-5 space-y-2" {...props} />,
                                    a: ({node, ...props}) => <a className="text-primary hover:underline" {...props} />,
                                }}
                            >
                                {data.content}
                            </ReactMarkdown>
                        </article>
                    )}
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
        <Header />
        <main className="flex-1 pt-32 pb-16 md:pt-40 md:pb-24">
            {renderContent()}
        </main>
        <Footer />
    </div>
  );
}

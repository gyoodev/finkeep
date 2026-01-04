'use client';
import { useLiveDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from '@/components/logo';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FileText } from 'lucide-react';

export function LegalContentPage({ pageId }: { pageId: string }) {
  const firestore = useFirestore();

  const contentRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return doc(firestore, 'legalContent', pageId);
  }, [firestore, pageId]);

  const { data, isLoading } = useLiveDoc<LegalContent>(contentRef);
  
  const pageTitle = pageId.charAt(0).toUpperCase() + pageId.slice(1);

  if (isLoading) {
    return (
        <div className="flex flex-col min-h-screen">
            <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-sm sm:h-16 sm:px-6">
                <Link href="/" className="flex items-center gap-2 font-semibold">
                    <Logo />
                    <span className="font-bold">FinKeep</span>
                </Link>
            </header>
            <main className="flex-1 container py-12 md:py-16 max-w-4xl mx-auto">
                <Skeleton className="h-12 w-1/2 mb-8" />
                <div className="space-y-4">
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-full" />
                    <Skeleton className="h-6 w-5/6" />
                    <Skeleton className="h-6 w-full mt-4" />
                    <Skeleton className="h-6 w-2/3" />
                </div>
            </main>
        </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
         <header className="sticky top-0 z-10 flex h-14 items-center border-b bg-background/80 px-4 backdrop-blur-sm sm:h-16 sm:px-6">
            <Link href="/" className="flex items-center gap-2 font-semibold">
                <Logo />
                <span className="font-bold">FinKeep</span>
            </Link>
        </header>
        <main className="flex-1">
            <div className="container mx-auto max-w-4xl py-12 md:py-16">
                 {!data ? (
                    <Alert>
                        <FileText className="h-4 w-4" />
                        <AlertTitle>{pageTitle} Content Not Available</AlertTitle>
                        <AlertDescription>
                          The content for this page has not been added yet. Please check back later.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <article className="prose dark:prose-invert max-w-none">
                        <ReactMarkdown
                            components={{
                                h1: ({node, ...props}) => <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-4" {...props} />,
                                h2: ({node, ...props}) => <h2 className="text-2xl font-bold mt-8 mb-4" {...props} />,
                                p: ({node, ...props}) => <p className="leading-7 text-muted-foreground" {...props} />,
                                ul: ({node, ...props}) => <ul className="list-disc pl-5 space-y-2" {...props} />,
                                a: ({node, ...props}) => <a className="text-primary hover:underline" {...props} />,
                            }}
                        >
                            {`# ${data.title}\n\n${data.content}`}
                        </ReactMarkdown>
                    </article>
                )}
            </div>
        </main>
    </div>
  );
}

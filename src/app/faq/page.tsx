
'use client';
import { LegalContentPage } from '../legal-content-page';
import { useLiveDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { FaqContent } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FileText } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export default function FAQPage() {
  const firestore = useFirestore();

  const contentRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return doc(firestore, 'legalContent', 'faq');
  }, [firestore]);

  const { data, isLoading } = useLiveDoc<FaqContent>(contentRef);
  
  const pageContent = (
      <div className="container mx-auto max-w-4xl">
           <Card className="bg-card/60 backdrop-blur-lg border-white/20">
              <CardHeader>
                  <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{data?.title || "Frequently Asked Questions"}</h1>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                    <div className="space-y-4">
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                            <Skeleton className="h-12 w-full" />
                    </div>
                ) : !data || !data.questions || data.questions.length === 0 ? (
                    <Alert>
                        <FileText className="h-4 w-4" />
                        <AlertTitle>Content Not Available</AlertTitle>
                        <AlertDescription>
                        The content for this page has not been added yet. Please check back later.
                        </AlertDescription>
                    </Alert>
                ) : (
                    <Accordion type="single" collapsible className="w-full">
                        {data.questions.map((item, index) => (
                            <AccordionItem value={`item-${index}`} key={index}>
                                <AccordionTrigger className="text-left">{item.question}</AccordionTrigger>
                                <AccordionContent>
                                    {item.answer}
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                )}
              </CardContent>
          </Card>
      </div>
  )

  return <LegalContentPage pageId="faq" content={pageContent} />;
}

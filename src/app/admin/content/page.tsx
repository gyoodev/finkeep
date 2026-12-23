'use client';

import { ContentEditForm } from './content-edit-form';
import { FaqEditForm } from './faq-edit-form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function AdminContentPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
        <p className="text-muted-foreground">
          Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
        </p>
      </div>

      <Tabs defaultValue="faq">
        <TabsList>
          <TabsTrigger value="faq">FAQ</TabsTrigger>
          <TabsTrigger value="terms">Terms</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
        </TabsList>
        {(['faq', 'terms', 'privacy'] as const).map((page) => (
          <TabsContent key={page} className="space-y-3 data-[state=inactive]:hidden" forceMount value={page}>
            <a
              className="inline-block text-sm text-primary mt-2"
              href={`/${page}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open published page ↗
            </a>
            {page === 'faq' ? <FaqEditForm /> : <ContentEditForm contentId={page} />}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

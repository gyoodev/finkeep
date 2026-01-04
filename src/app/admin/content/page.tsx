
'use client';

import { ContentEditForm } from './content-edit-form';
import { FaqEditForm } from './faq-edit-form';

export default function AdminContentPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
        <p className="text-muted-foreground">
          Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
        </p>
      </div>

      <div className="space-y-6">
        <FaqEditForm />
        <ContentEditForm contentId="terms" />
        <ContentEditForm contentId="privacy" />
      </div>
    </div>
  );
}

'use client';

import { useLiveCollection, useFirestore, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, query, doc } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { useAdmin } from '@/hooks/use-admin';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';

const contentFormSchema = z.object({
  contentItems: z.array(z.object({
    id: z.string(),
    title: z.string().min(3, 'Title must be at least 3 characters.'),
    content: z.string().min(10, 'Content must be at least 10 characters.'),
  })),
});

type ContentFormValues = z.infer<typeof contentFormSchema>;

export default function AdminContentPage() {
  const firestore = useFirestore();
  const { isAdmin } = useAdmin();
  const { toast } = useToast();

  const contentQuery = useMemoFirebase(() => {
    if (!firestore || !isAdmin) return null;
    return query(collection(firestore, 'legalContent'));
  }, [firestore, isAdmin]);

  const { data: legalContent, isLoading } = useLiveCollection<LegalContent>(contentQuery);

  const form = useForm<ContentFormValues>({
    resolver: zodResolver(contentFormSchema),
    defaultValues: {
      contentItems: []
    }
  });

  const { fields, replace } = useFieldArray({
    control: form.control,
    name: 'contentItems',
  });

  useEffect(() => {
    if (legalContent) {
      // 'replace' is safer than 'reset' when working with field arrays
      // as it correctly manages the array fields state.
      replace(legalContent);
    }
  }, [legalContent, replace]);

  async function onSubmit(data: ContentFormValues) {
    if (!firestore) return;

    try {
        const updatePromises = data.contentItems.map(item => {
            const docRef = doc(firestore, 'legalContent', item.id);
            // Use updateDocumentNonBlocking for optimistic UI updates
            return updateDocumentNonBlocking(docRef, {
                title: item.title,
                content: item.content
            });
        });
        
        await Promise.all(updatePromises);

        toast({
            title: 'Content Updated',
            description: 'All legal content pages have been updated successfully.',
        });
    } catch (error) {
        console.error('Error updating content:', error);
        toast({
            title: 'Update Failed',
            description: 'There was an error saving the content. Please try again.',
            variant: 'destructive',
        });
    }
  }
  
  if (isLoading) {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
                <p className="text-muted-foreground">
                    Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
                </p>
            </div>
            <div className="space-y-4">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Page Content</h1>
        <p className="text-muted-foreground">
          Edit the content for the FAQ, Terms of Use, and Privacy Policy pages.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {fields.map((field, index) => (
            <Card key={field.id}>
              <CardHeader>
                <CardTitle className="capitalize">{field.id.replace(/([A-Z])/g, ' $1')}</CardTitle>
                <CardDescription>Edit content for the {field.title} page.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name={`contentItems.${index}.title`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name={`contentItems.${index}.content`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Content</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={10} />
                      </FormControl>
                       <FormDescription>
                        You can use basic markdown for formatting (e.g., # Title, ## Subtitle, * for lists).
                       </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          ))}
            <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                    </>
                ) : 'Save All Changes'}
            </Button>
        </form>
      </Form>
    </div>
  );
}

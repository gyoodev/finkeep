'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, setDocumentNonBlocking, useLiveDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { LegalContent } from '@/lib/types';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

const contentFormSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters.'),
  content: z.string().min(10, 'Content must be at least 10 characters.'),
});

type ContentFormValues = z.infer<typeof contentFormSchema>;

interface ContentEditFormProps {
    contentId: 'terms' | 'privacy';
}

export function ContentEditForm({ contentId }: ContentEditFormProps) {
    const { firestore } = useFirebase();
    const { toast } = useToast();

    const docRef = useMemoFirebase(() => firestore ? doc(firestore, 'legalContent', contentId) : null, [firestore, contentId]);
    const { data: contentData, isLoading } = useLiveDoc<LegalContent>(docRef);

    const form = useForm<ContentFormValues>({
        resolver: zodResolver(contentFormSchema),
        defaultValues: {
            title: '',
            content: '',
        },
    });

    useEffect(() => {
        if (contentData) {
            form.reset({
                title: contentData.title || '',
                content: contentData.content || '',
            });
        }
    }, [contentData, form]);

    async function onSubmit(data: ContentFormValues) {
        if (!firestore) {
            toast({
                title: "Error",
                description: "Firestore is not available. Please try again.",
                variant: "destructive"
            });
            return;
        };

        const docRef = doc(firestore, 'legalContent', contentId);
        
        try {
            setDocumentNonBlocking(docRef, data, { merge: true });
            toast({
                title: "Content Updated",
                description: `The "${data.title}" page has been updated successfully.`
            });
            form.reset(data); // Reset form with new default values to clear "dirty" state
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
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-24 w-full" />
                </CardContent>
                <CardFooter>
                    <Skeleton className="h-10 w-24" />
                </CardFooter>
            </Card>
        )
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
                <Card>
                    <CardHeader>
                        <CardTitle className="capitalize">{contentId.replace(/([A-Z])/g, ' $1')}</CardTitle>
                        <CardDescription>Edit content for the {form.getValues('title') || contentId} page.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <FormField
                            control={form.control}
                            name="title"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Title</FormLabel>
                                    <FormControl>
                                        <Input {...field} placeholder={`Title for ${contentId} page`} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="content"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Content</FormLabel>
                                    <FormControl>
                                        <Textarea {...field} rows={12} placeholder="Enter your page content here..."/>
                                    </FormControl>
                                    <FormDescription>
                                        You can use basic markdown for formatting (e.g., # Title, ## Subtitle, * for lists).
                                    </FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </CardContent>
                    <CardFooter>
                         <Button type="submit" disabled={form.formState.isSubmitting || !form.formState.isDirty}>
                            {form.formState.isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : 'Save Changes'}
                        </Button>
                    </CardFooter>
                </Card>
            </form>
        </Form>
    );
}

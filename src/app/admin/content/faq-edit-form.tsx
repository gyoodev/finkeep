
'use client';

import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, setDocumentNonBlocking, useLiveDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import type { FaqContent } from '@/lib/types';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

const faqFormSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters.'),
  questions: z.array(
    z.object({
      question: z.string().min(5, 'Question must be at least 5 characters.'),
      answer: z.string().min(10, 'Answer must be at least 10 characters.'),
    })
  ),
});

type FaqFormValues = z.infer<typeof faqFormSchema>;

export function FaqEditForm() {
    const { firestore } = useFirebase();
    const { toast } = useToast();

    const docRef = useMemoFirebase(() => firestore ? doc(firestore, 'legalContent', 'faq') : null, [firestore]);
    const { data: faqData, isLoading } = useLiveDoc<FaqContent>(docRef);

    const form = useForm<FaqFormValues>({
        resolver: zodResolver(faqFormSchema),
        defaultValues: {
            title: '',
            questions: [],
        },
    });

    const { fields, append, remove } = useFieldArray({
        control: form.control,
        name: "questions"
    });

    useEffect(() => {
        if (faqData) {
            form.reset({
                title: faqData.title || 'Frequently Asked Questions',
                questions: faqData.questions || [],
            });
        }
    }, [faqData, form]);

    async function onSubmit(data: FaqFormValues) {
        if (!firestore) {
            toast({
                title: "Error",
                description: "Firestore is not available. Please try again.",
                variant: "destructive"
            });
            return;
        };

        const docRef = doc(firestore, 'legalContent', 'faq');
        
        try {
            setDocumentNonBlocking(docRef, data, { merge: true });
            toast({
                title: "FAQ Page Updated",
                description: `The FAQ page has been updated successfully.`
            });
            form.reset(data); // Reset form with new default values to clear "dirty" state
        } catch (error) {
            console.error('Error updating content:', error);
            toast({
                title: 'Update Failed',
                description: 'There was an error saving the FAQ content. Please try again.',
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
                    <Skeleton className="h-24 w-full" />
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
                        <CardTitle>Frequently Asked Questions</CardTitle>
                        <CardDescription>Manage the questions and answers on the FAQ page.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <FormField
                            control={form.control}
                            name="title"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Page Title</FormLabel>
                                    <FormControl>
                                        <Input {...field} placeholder="Title for the FAQ page" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        
                        <div className="space-y-4">
                            <FormLabel>Questions & Answers</FormLabel>
                            {fields.map((field, index) => (
                                <div key={field.id} className="p-4 border rounded-lg space-y-4 relative">
                                     <Button 
                                        type="button"
                                        variant="ghost" 
                                        size="icon" 
                                        className="absolute top-2 right-2 text-muted-foreground hover:text-destructive"
                                        onClick={() => remove(index)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                    <FormField
                                        control={form.control}
                                        name={`questions.${index}.question`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Question {index + 1}</FormLabel>
                                                <FormControl>
                                                    <Input {...field} placeholder="Enter the question" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name={`questions.${index}.answer`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Answer {index + 1}</FormLabel>
                                                <FormControl>
                                                    <Textarea {...field} placeholder="Enter the answer" />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            ))}
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => append({ question: '', answer: '' })}
                            >
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Add Question
                            </Button>
                        </div>

                    </CardContent>
                    <CardFooter>
                         <Button type="submit" disabled={form.formState.isSubmitting || !form.formState.isDirty}>
                            {form.formState.isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Saving...
                                </>
                            ) : 'Save FAQ Page'}
                        </Button>
                    </CardFooter>
                </Card>
            </form>
        </Form>
    );
}


'use client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirestore, addDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import type { Plan } from "@/lib/types";
import { Trash } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

const planFormSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters."),
    description: z.string().min(10, "Description must be at least 10 characters."),
    price: z.coerce.number().min(0, "Price cannot be negative."),
    features: z.array(z.object({ value: z.string().min(1, "Feature cannot be empty.") })).min(1, "At least one feature is required."),
    isPopular: z.boolean(),
});

type PlanFormValues = z.infer<typeof planFormSchema>;

interface PlanSheetProps {
    plan?: Plan;
    children: React.ReactNode;
}

export function PlanSheet({ plan, children }: PlanSheetProps) {
    const { firestore } = useFirestore();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);

    const form = useForm<PlanFormValues>({
        resolver: zodResolver(planFormSchema),
        defaultValues: {
            name: "",
            description: "",
            price: 0,
            features: [{ value: "" }],
            isPopular: false,
        },
    });

    const { fields, append, remove } = useFieldArray({
        control: form.control,
        name: "features"
    });

    useEffect(() => {
        if (isOpen && plan) {
            form.reset({
                name: plan.name,
                description: plan.description,
                price: plan.price,
                features: plan.features.map(f => ({ value: f })),
                isPopular: plan.isPopular,
            });
        } else if (!isOpen) {
            form.reset();
        }
    }, [isOpen, plan, form]);

    async function onSubmit(data: PlanFormValues) {
        if (!firestore) return;

        const planData = {
            ...data,
            features: data.features.map(f => f.value),
        };

        try {
            if (plan) {
                // Update existing plan
                const planRef = doc(firestore, "plans", plan.id);
                updateDocumentNonBlocking(planRef, planData);
                toast({
                    title: "Plan Updated",
                    description: `The "${data.name}" plan has been updated.`,
                });
            } else {
                // Create new plan
                const plansRef = collection(firestore, "plans");
                await addDocumentNonBlocking(plansRef, planData);
                toast({
                    title: "Plan Created",
                    description: `The "${data.name}" plan has been created.`,
                });
            }
            form.reset();
            setIsOpen(false);
        } catch (error) {
            console.error("Error saving plan:", error);
            toast({
                title: `Failed to ${plan ? 'Update' : 'Create'} Plan`,
                description: "There was an error saving the plan. Please try again.",
                variant: "destructive"
            });
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>{children}</SheetTrigger>
            <SheetContent className="sm:max-w-lg flex flex-col">
                <SheetHeader>
                    <SheetTitle>{plan ? 'Edit Plan' : 'Create New Plan'}</SheetTitle>
                    <SheetDescription>
                        {plan ? 'Update the details of this plan.' : 'Fill in the details for the new plan.'}
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-grow overflow-hidden">
                        <ScrollArea className="flex-grow pr-6">
                            <div className="space-y-4 py-4">
                                <FormField
                                    control={form.control}
                                    name="name"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Plan Name</FormLabel>
                                            <FormControl>
                                                <Input placeholder="e.g. Pro" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="description"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Description</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="A short description of the plan." {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="price"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Price (USD per month)</FormLabel>
                                            <FormControl>
                                                <Input type="number" placeholder="9.99" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <div>
                                    <FormLabel>Features</FormLabel>
                                    <div className="space-y-2 mt-2">
                                        {fields.map((field, index) => (
                                            <FormField
                                                key={field.id}
                                                control={form.control}
                                                name={`features.${index}.value`}
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <div className="flex items-center gap-2">
                                                            <FormControl>
                                                                <Input placeholder="e.g. Unlimited transactions" {...field} />
                                                            </FormControl>
                                                            <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                                                <Trash className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                        ))}
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="mt-2"
                                        onClick={() => append({ value: "" })}
                                        >
                                        Add Feature
                                    </Button>
                                </div>
                                <FormField
                                    control={form.control}
                                    name="isPopular"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                        <div className="space-y-0.5">
                                            <FormLabel>Mark as Popular</FormLabel>
                                            <FormMessage />
                                        </div>
                                        <FormControl>
                                            <Switch
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                            />
                                        </FormControl>
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </ScrollArea>
                        <SheetFooter className="pt-4">
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? "Saving..." : "Save Plan"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

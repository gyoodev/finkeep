
"use client"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirebase, useUser } from "@/firebase";
import { doc, writeBatch, collection } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import type { Budget } from "@/lib/types";

const addFundsFormSchema = z.object({
    amount: z.coerce.number().positive("Amount must be a positive number."),
});

type AddFundsFormValues = z.infer<typeof addFundsFormSchema>;

interface AddFundsSheetProps {
    budget: Budget;
    children: React.ReactNode;
}

const predefinedAmounts = [10, 20, 50, 100];


export function AddFundsSheet({ budget, children }: AddFundsSheetProps) {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);

    const form = useForm<AddFundsFormValues>({
        resolver: zodResolver(addFundsFormSchema),
        defaultValues: {
            amount: 0,
        },
    });

    async function onSubmit(data: AddFundsFormValues) {
        if (!user || !firestore) {
            toast({ title: "Error", description: "You must be logged in to add funds.", variant: "destructive" });
            return;
        }

        try {
            const batch = writeBatch(firestore);

            const budgetRef = doc(firestore, "users", user.uid, "budgets", budget.id);
            const newSpent = (budget.spent || 0) + data.amount;
            batch.update(budgetRef, { spent: newSpent });

            const fundHistoryRef = doc(collection(firestore, "users", user.uid, "budgets", budget.id, "fundHistory"));
            batch.set(fundHistoryRef, {
                amount: data.amount,
                date: new Date().toISOString(),
            });

            await batch.commit();

            toast({
                title: "Funds Added",
                description: `Successfully added funds to your ${budget.category} budget.`,
            });
            form.reset();
            setIsOpen(false);
        } catch (error) {
            console.error("Failed to add funds:", error);
            toast({
                title: "Failed to Add Funds",
                description: "There was an error adding funds. Please try again.",
                variant: "destructive"
            });
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) form.reset();
        }}>
            <SheetTrigger asChild>
                {children}
            </SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Add Funds to {budget.category}</SheetTitle>
                    <SheetDescription>
                        Increase the saved/spent amount for this budget. This will update your progress.
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Amount to Add</FormLabel>
                                    <div className="flex gap-2 mb-2">
                                        {predefinedAmounts.map((amount) => (
                                            <Button
                                                key={amount}
                                                type="button"
                                                variant="outline"
                                                onClick={() => form.setValue('amount', amount, { shouldValidate: true })}
                                            >
                                                {amount}
                                            </Button>
                                        ))}
                                    </div>
                                    <FormControl>
                                        <Input type="number" placeholder="0.00" {...field} step="0.01" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <SheetFooter>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? "Adding..." : "Add Funds"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}


"use client"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirebase, useUser } from "@/firebase";
import { collection, addDoc, query, where, getDocs } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { categoryIcons } from "@/lib/data";

const budgetFormSchema = z.object({
    category: z.string().min(1, "Please select a category."),
    allocated: z.coerce.number().positive("Allocated amount must be a positive number."),
});

type BudgetFormValues = z.infer<typeof budgetFormSchema>;

// Exclude categories that are typically for income
const budgetCategories = Object.keys(categoryIcons).filter(category => 
    !['Salary', 'Freelance', 'Investments'].includes(category)
);

export function AddBudgetSheet() {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);

    const form = useForm<BudgetFormValues>({
        resolver: zodResolver(budgetFormSchema),
        defaultValues: {
            category: "",
            allocated: 0,
        },
    });

    async function onSubmit(data: BudgetFormValues) {
        if (!user) {
            toast({ title: "Error", description: "You must be logged in to add a budget.", variant: "destructive" });
            return;
        }

        try {
            const budgetsRef = collection(firestore, "users", user.uid, "budgets");

            // Check if a budget for this category already exists
            const q = query(budgetsRef, where("category", "==", data.category));
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                form.setError("category", {
                    type: "manual",
                    message: "A budget for this category already exists.",
                });
                return;
            }

            await addDoc(budgetsRef, {
                ...data,
                spent: 0,
                userId: user.uid
            });

            toast({
                title: "Budget Added",
                description: `Your new budget for ${data.category} has been saved.`,
            });
            form.reset();
            setIsOpen(false);
            // Note: Data will refresh automatically if using a real-time listener like in DataProvider
        } catch (error) {
            console.error("Failed to add budget:", error);
            toast({
                title: "Failed to Add Budget",
                description: "There was an error saving your budget. Please try again.",
                variant: "destructive"
            });
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
                form.reset();
            }
        }}>
            <SheetTrigger asChild>
                <Button size="sm">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    New Budget
                </Button>
            </SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Add a New Budget</SheetTitle>
                    <SheetDescription>
                        Create a budget for a specific category. You can only have one budget per category.
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
                        <FormField
                            control={form.control}
                            name="category"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Category</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select a category" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {budgetCategories.map(category => (
                                                <SelectItem key={category} value={category}>{category}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="allocated"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Allocated Amount</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="0.00" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <SheetFooter>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? "Saving..." : "Save Budget"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}


"use client"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, PlusCircle } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirebase, useUser, addDocumentNonBlocking } from "@/firebase";
import { collection, writeBatch, query, where, getDocs, doc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { categoryIcons } from "@/lib/data";

const transactionFormSchema = z.object({
    type: z.enum(["Expense", "Income"]),
    description: z.string().min(2, "Description must be at least 2 characters."),
    amount: z.coerce.number().positive("Amount must be a positive number."),
    category: z.string().min(1, "Please select a category."),
    date: z.date(),
    paymentMethod: z.enum(["Credit Card", "Bank Transfer", "Cash"])
});

type TransactionFormValues = z.infer<typeof transactionFormSchema>;

const incomeCategories = ['Salary', 'Freelance', 'Investments', 'Other'];
const expenseCategories = Object.keys(categoryIcons).filter(c => !incomeCategories.includes(c) || c === 'Other');


export function AddTransactionSheet() {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);

    const form = useForm<TransactionFormValues>({
        resolver: zodResolver(transactionFormSchema),
        defaultValues: {
            type: "Expense",
            description: "",
            amount: 0,
            category: "",
            date: new Date(),
            paymentMethod: "Credit Card"
        },
    });

    const transactionType = form.watch("type");

    async function onSubmit(data: TransactionFormValues) {
        if (!user) {
            toast({ title: "Error", description: "You must be logged in to add a transaction.", variant: "destructive" });
            return;
        }

        const transactionData = {
            ...data,
            date: data.date.toISOString(),
            userId: user.uid
        };

        try {
            const batch = writeBatch(firestore);
            const transactionsRef = collection(firestore, "users", user.uid, "transactions");
            const newTransactionRef = doc(transactionsRef); // Create a new doc ref to add to batch
            batch.set(newTransactionRef, transactionData);

            // If it's an expense, update the corresponding budget
            if (data.type === 'Expense') {
                const budgetsRef = collection(firestore, "users", user.uid, "budgets");
                const q = query(budgetsRef, where("category", "==", data.category));
                const querySnapshot = await getDocs(q);

                if (!querySnapshot.empty) {
                    const budgetDoc = querySnapshot.docs[0];
                    const currentSpent = budgetDoc.data().spent || 0;
                    batch.update(budgetDoc.ref, { spent: currentSpent + data.amount });
                }
            }
            
            await batch.commit();

            toast({
                title: "Transaction Added",
                description: "Your new transaction has been saved successfully.",
            });
            form.reset();
            setIsOpen(false);
        } catch (error) {
            console.error("Error adding transaction: ", error)
            toast({
                title: "Failed to Add Transaction",
                description: "There was an error saving your transaction. Please try again.",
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
                <Button size="sm" className="ml-auto gap-1">
                    <PlusCircle className="h-4 w-4" />
                    Add Transaction
                </Button>
            </SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Add a New Transaction</SheetTitle>
                    <SheetDescription>
                        Fill in the details for your new transaction. Click save when you're done.
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Type</FormLabel>
                                    <Select onValueChange={(value) => {
                                        field.onChange(value);
                                        form.setValue('category', ''); // Reset category on type change
                                    }} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="Expense">Expense</SelectItem>
                                            <SelectItem value="Income">Income</SelectItem>
                                        </SelectContent>
                                    </Select>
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
                                        <Input placeholder="e.g. Groceries" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Amount</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="0.00" {...field} step="0.01" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="category"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Category</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select a category" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {(transactionType === 'Income' ? incomeCategories : expenseCategories).map(cat => (
                                                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="date"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Date</FormLabel>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <FormControl>
                                                <Button
                                                    variant={"outline"}
                                                    className={cn(
                                                        "w-full pl-3 text-left font-normal",
                                                        !field.value && "text-muted-foreground"
                                                    )}
                                                >
                                                    {field.value ? (
                                                        format(field.value, "PPP")
                                                    ) : (
                                                        <span>Pick a date</span>
                                                    )}
                                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                </Button>
                                            </FormControl>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0" align="start">
                                            <Calendar
                                                mode="single"
                                                selected={field.value}
                                                onSelect={field.onChange}
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="paymentMethod"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Payment Method</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select payment method" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="Credit Card">Credit Card</SelectItem>
                                            <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                                            <SelectItem value="Cash">Cash</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <SheetFooter>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? "Saving..." : "Save transaction"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

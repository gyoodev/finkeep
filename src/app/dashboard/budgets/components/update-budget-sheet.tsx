
"use client"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MoreVertical } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirebase, useUser, updateDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase";
import { doc } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import type { Budget } from "@/lib/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AddFundsSheet } from "./add-funds-sheet";
import { FundHistorySheet } from "./fund-history-sheet";

const budgetFormSchema = z.object({
    allocated: z.coerce.number().positive("Allocated amount must be a positive number."),
});

type BudgetFormValues = z.infer<typeof budgetFormSchema>;

interface UpdateBudgetSheetProps {
    budget: Budget;
}

export function UpdateBudgetSheet({ budget }: UpdateBudgetSheetProps) {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isSheetOpen, setIsSheetOpen] = useState(false);

    const form = useForm<BudgetFormValues>({
        resolver: zodResolver(budgetFormSchema),
        defaultValues: {
            allocated: budget.allocated,
        },
    });

    function onSheetOpenChange(open: boolean) {
        setIsSheetOpen(open);
        if (!open) {
            form.reset({ allocated: budget.allocated });
        }
    }

    async function onSubmit(data: BudgetFormValues) {
        if (!user) {
            toast({ title: "Error", description: "You must be logged in to update a budget.", variant: "destructive" });
            return;
        }

        try {
            const budgetRef = doc(firestore, "users", user.uid, "budgets", budget.id);
            updateDocumentNonBlocking(budgetRef, { allocated: data.allocated });
            toast({
                title: "Budget Updated",
                description: `Your budget for ${budget.category} has been updated.`,
            });
            form.reset({ allocated: data.allocated });
            setIsSheetOpen(false);
        } catch (error) {
            console.error("Failed to update budget:", error);
            toast({
                title: "Failed to Update Budget",
                description: "There was an error saving your budget. Please try again.",
                variant: "destructive"
            });
        }
    }

    async function handleDelete() {
        if (!user) {
            toast({ title: "Error", description: "You must be logged in to delete a budget.", variant: "destructive" });
            return;
        }

        try {
            const budgetRef = doc(firestore, "users", user.uid, "budgets", budget.id);
            deleteDocumentNonBlocking(budgetRef);
            toast({
                title: "Budget Deleted",
                description: `The budget for ${budget.category} has been deleted.`,
                variant: "destructive"
            });
        } catch (error) {
            console.error("Failed to delete budget:", error);
            toast({
                title: "Failed to Delete Budget",
                description: "There was an error deleting your budget. Please try again.",
                variant: "destructive"
            });
        }
    }

    const handleToggleCompleted = () => {
        if (!user) return;
        const budgetRef = doc(firestore, "users", user.uid, "budgets", budget.id);
        const newStatus = !budget.isCompleted;
        updateDocumentNonBlocking(budgetRef, { isCompleted: newStatus });
        toast({
            title: `Budget ${newStatus ? 'Completed' : 'Re-opened'}`,
            description: `Budget for ${budget.category} has been marked as ${newStatus ? 'completed' : 'not completed'}.`
        });
    }

    return (
        <>
            <Sheet open={isSheetOpen} onOpenChange={onSheetOpenChange}>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <AddFundsSheet budget={budget}>
                             <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Add Funds</DropdownMenuItem>
                        </AddFundsSheet>
                        <SheetTrigger asChild>
                           <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Edit Budget</DropdownMenuItem>
                        </SheetTrigger>
                         <FundHistorySheet budget={budget}>
                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>History</DropdownMenuItem>
                        </FundHistorySheet>
                        <DropdownMenuItem onSelect={handleToggleCompleted}>
                            {budget.isCompleted ? 'Mark as Incomplete' : 'Mark as Completed'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <DropdownMenuItem
                                    className="text-red-500"
                                    onSelect={(e) => e.preventDefault()}
                                >
                                    Delete
                                </DropdownMenuItem>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete your budget
                                    for the <strong>{budget.category}</strong> category.
                                </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                    onClick={handleDelete}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                    Delete
                                </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </DropdownMenuContent>
                </DropdownMenu>

                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>Edit Budget: {budget.category}</SheetTitle>
                        <SheetDescription>
                           Update the allocated amount for this budget category.
                        </SheetDescription>
                    </SheetHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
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
                                    {form.formState.isSubmitting ? "Saving..." : "Save Changes"}
                                </Button>
                            </SheetFooter>
                        </form>
                    </Form>
                </SheetContent>
            </Sheet>
        </>
    );
}

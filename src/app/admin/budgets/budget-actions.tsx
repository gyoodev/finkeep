
'use client';

import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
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
} from '@/components/ui/alert-dialog';
import { useFirestore, deleteDocumentNonBlocking } from '@/firebase';
import type { Budget } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface BudgetActionsProps {
  budget: Budget;
}

export function BudgetActions({ budget }: BudgetActionsProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleDeleteBudget = async () => {
    if (!firestore) return;
    const budgetRef = doc(firestore, `users`, budget.userId, 'budgets', budget.id);
    
    deleteDocumentNonBlocking(budgetRef);

    toast({
        title: "Budget Deleted",
        description: `Budget for ${budget.category} has been permanently deleted.`,
        variant: 'destructive',
    });
  };

  return (
    <>
      <DropdownMenuSeparator />
       <AlertDialog>
        <AlertDialogTrigger asChild>
            <DropdownMenuItem
                className="text-red-500"
                onSelect={(e) => e.preventDefault()}
            >
                Delete budget
            </DropdownMenuItem>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the budget
                and its associated data from the servers.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDeleteBudget}
            >
                Delete
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

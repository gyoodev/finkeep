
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
import type { Investment } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface InvestmentActionsProps {
  investment: Investment;
}

export function InvestmentActions({ investment }: InvestmentActionsProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleDeleteInvestment = async () => {
    if (!firestore) return;
    const investmentRef = doc(firestore, `users`, investment.userId, 'investments', investment.id);
    
    deleteDocumentNonBlocking(investmentRef);

    toast({
        title: "Investment Deleted",
        description: `Investment ${investment.name} has been permanently deleted.`,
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
                Delete investment
            </DropdownMenuItem>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the investment
                and its associated data from the servers.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDeleteInvestment}
            >
                Delete
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

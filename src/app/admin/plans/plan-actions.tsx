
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
import type { Plan } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface PlanActionsProps {
  plan: Plan;
}

export function PlanActions({ plan }: PlanActionsProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleDeletePlan = async () => {
    if (!firestore) return;
    const planRef = doc(firestore, 'plans', plan.id);
    
    deleteDocumentNonBlocking(planRef);

    toast({
        title: "Plan Deleted",
        description: `Plan "${plan.name}" has been permanently deleted.`,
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
                Delete plan
            </DropdownMenuItem>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the plan
                and it will no longer be visible to users.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDeletePlan}
            >
                Delete
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

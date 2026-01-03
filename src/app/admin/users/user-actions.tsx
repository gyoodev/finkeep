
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
import { useFirestore, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import type { UserProfile } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface UserActionsProps {
  user: UserProfile;
}

export function UserActions({ user }: UserActionsProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleToggleAdmin = async () => {
    if (!firestore) return;
    const userRef = doc(firestore, `users`, user.id);
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    
    updateDocumentNonBlocking(userRef, { role: newRole });

    toast({
        title: "User Updated",
        description: `${user.name} has been made a ${newRole}.`
    });
  };

  const handleDeleteUser = async () => {
    if (!firestore) return;
    const userRef = doc(firestore, `users`, user.id);
    
    deleteDocumentNonBlocking(userRef);

    toast({
        title: "User Deleted",
        description: `${user.name} has been permanently deleted.`,
        variant: 'destructive',
    });
  };

  return (
    <>
      <DropdownMenuItem onSelect={(e) => e.preventDefault()} onClick={handleToggleAdmin}>
        {user.role === 'admin' ? 'Remove from Admins' : 'Make Admin'}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
       <AlertDialog>
        <AlertDialogTrigger asChild>
            <DropdownMenuItem
                className="text-red-500"
                onSelect={(e) => e.preventDefault()}
            >
                Delete user
            </DropdownMenuItem>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the user
                account and remove their data from our servers.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDeleteUser}
            >
                Delete
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

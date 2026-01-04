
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
import type { ContactMessage } from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

interface MessageActionsProps {
  message: ContactMessage;
}

export function MessageActions({ message }: MessageActionsProps) {
  const firestore = useFirestore();
  const { toast } = useToast();

  const handleDeleteMessage = async () => {
    if (!firestore) return;
    const messageRef = doc(firestore, 'contactMessages', message.id);
    
    deleteDocumentNonBlocking(messageRef);

    toast({
        title: "Message Deleted",
        description: `Message from ${message.name} has been permanently deleted.`,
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
                Delete message
            </DropdownMenuItem>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete this message.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDeleteMessage}
            >
                Delete
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

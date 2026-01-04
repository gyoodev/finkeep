
'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ContactMessage } from '@/lib/types';
import { ReactNode } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MessageDetailsDialogProps {
  message: ContactMessage;
  children: ReactNode;
}

export function MessageDetailsDialog({ message, children }: MessageDetailsDialogProps) {
  const formattedDate = message.createdAt
    ? new Date(message.createdAt).toLocaleString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'N/A';

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Message from {message.name}</DialogTitle>
          <DialogDescription>
            <a href={`mailto:${message.email}`} className="text-primary hover:underline">{message.email}</a>
            <span className="mx-2 text-muted-foreground">•</span>
            <span>{formattedDate}</span>
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh] mt-4">
            <p className="text-sm whitespace-pre-wrap pr-6">{message.message}</p>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

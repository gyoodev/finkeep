
'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableRow,
} from '@/components/ui/table';
import type { UserProfile } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { ReactNode } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';


interface UserDetailsDialogProps {
  user: UserProfile;
  children: ReactNode;
}

const DetailRow = ({ label, value }: { label: string; value: ReactNode }) => (
    <TableRow>
        <TableCell className="font-medium text-muted-foreground">{label}</TableCell>
        <TableCell className="text-right">{value}</TableCell>
    </TableRow>
);

export function UserDetailsDialog({ user, children }: UserDetailsDialogProps) {
  
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader className="items-center text-center">
            <Avatar className="h-24 w-24 border">
                <AvatarImage src={`https://avatar.vercel.sh/${user.email}.png`} alt={user.name} />
                <AvatarFallback>{user.name?.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="pt-2">
                <DialogTitle className="text-2xl">{user.name}</DialogTitle>
                <DialogDescription>{user.email}</DialogDescription>
            </div>
        </DialogHeader>
        <div className="py-4">
            <Table>
                <TableBody>
                    <DetailRow label="User ID" value={<span className="font-mono text-xs">{user.id}</span>} />
                    <DetailRow label="Role" value={<Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="capitalize">{user.role}</Badge>} />
                    <DetailRow label="Monthly Salary" value={`${user.monthlySalary} ${user.currency}`} />
                    <DetailRow label="Risk Tolerance" value={user.riskTolerance} />
                    <DetailRow label="Phone Number" value={user.phoneNumber ? `${user.phoneCountryCode} ${user.phoneNumber}` : '-'} />
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

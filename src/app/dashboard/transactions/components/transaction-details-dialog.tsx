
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
import type { Transaction } from '@/lib/types';
import { useData } from '@/context/data-context';
import { Badge } from '@/components/ui/badge';
import { ReactNode } from 'react';

interface TransactionDetailsDialogProps {
  transaction: Transaction;
  children: ReactNode;
}

const DetailRow = ({ label, value }: { label: string; value: ReactNode }) => (
    <TableRow>
        <TableCell className="font-medium text-muted-foreground">{label}</TableCell>
        <TableCell className="text-right">{value}</TableCell>
    </TableRow>
);


export function TransactionDetailsDialog({ transaction, children }: TransactionDetailsDialogProps) {
  const { userData } = useData();
  const currency = userData.userProfile?.currency || 'USD';

  const formatCurrency = (amount: number) => {
    const formatted = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
    }).format(amount);
    return transaction.type === 'Income' ? `+${formatted}` : `-${formatted}`;
  };

  const formattedDate = new Date(transaction.date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transaction Details</DialogTitle>
          <DialogDescription>
            Viewing details for transaction ID: {transaction.id}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Table>
                <TableBody>
                    <DetailRow label="Description" value={transaction.description} />
                    <DetailRow label="Amount" value={
                        <span className={transaction.type === 'Income' ? 'text-green-600' : ''}>
                            {formatCurrency(transaction.amount)}
                        </span>
                    } />
                    <DetailRow label="Type" value={
                        <Badge variant={transaction.type === 'Income' ? 'default' : 'secondary'} className={transaction.type === 'Income' ? 'bg-green-100 text-green-800' : ''}>
                            {transaction.type}
                        </Badge>
                    } />
                    <DetailRow label="Category" value={transaction.category} />
                    <DetailRow label="Date" value={formattedDate} />
                    <DetailRow label="Payment Method" value={transaction.paymentMethod} />
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

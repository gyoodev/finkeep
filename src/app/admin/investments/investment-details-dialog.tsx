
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
import type { Investment } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { ReactNode } from 'react';

interface InvestmentDetailsDialogProps {
  investment: Investment;
  children: ReactNode;
}

const DetailRow = ({ label, value }: { label: string; value: ReactNode }) => (
    <TableRow>
        <TableCell className="font-medium text-muted-foreground">{label}</TableCell>
        <TableCell className="text-right">{value}</TableCell>
    </TableRow>
);

export function InvestmentDetailsDialog({ investment, children }: InvestmentDetailsDialogProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
  };
  
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
  }

  const purchaseValue = investment.quantity * investment.purchasePrice;

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Investment Details: {investment.name}</DialogTitle>
          <DialogDescription>
            Viewing details for investment ID: {investment.id}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Table>
                <TableBody>
                    <DetailRow label="User ID" value={investment.userId} />
                    <DetailRow label="Name" value={investment.name} />
                    <DetailRow label="Symbol" value={investment.symbol} />
                    <DetailRow label="Type" value={<Badge className="capitalize">{investment.type}</Badge>} />
                    <DetailRow label="Quantity" value={investment.quantity} />
                    <DetailRow label="Purchase Price" value={formatCurrency(investment.purchasePrice)} />
                    <DetailRow label="Purchase Value" value={formatCurrency(purchaseValue)} />
                    <DetailRow label="Purchase Date" value={formatDate(investment.purchaseDate)} />
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

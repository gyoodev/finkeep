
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
import type { Budget } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { ReactNode } from 'react';
import { Progress } from '@/components/ui/progress';

interface BudgetDetailsDialogProps {
  budget: Budget;
  children: ReactNode;
}

const DetailRow = ({ label, value }: { label: string; value: ReactNode }) => (
    <TableRow>
        <TableCell className="font-medium text-muted-foreground">{label}</TableCell>
        <TableCell className="text-right">{value}</TableCell>
    </TableRow>
);

export function BudgetDetailsDialog({ budget, children }: BudgetDetailsDialogProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
  };
  
  const progress = budget.allocated > 0 ? (budget.spent / budget.allocated) * 100 : 0;
  
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Budget Details: {budget.category}</DialogTitle>
          <DialogDescription>
            Viewing details for budget ID: {budget.id}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Table>
                <TableBody>
                    <DetailRow label="User ID" value={budget.userId} />
                    <DetailRow label="Category" value={budget.category} />
                    <DetailRow label="Allocated" value={formatCurrency(budget.allocated)} />
                    <DetailRow label="Spent" value={formatCurrency(budget.spent)} />
                    <DetailRow label="Remaining" value={formatCurrency(budget.allocated - budget.spent)} />
                    <DetailRow label="Progress" value={
                        <div className="flex flex-col items-end gap-1">
                            <Progress value={progress} className="w-24" />
                            <span className="text-xs text-muted-foreground">{progress.toFixed(0)}%</span>
                        </div>
                    } />
                     <DetailRow label="Completed" value={
                        <Badge variant={budget.isCompleted ? 'default' : 'secondary'}>
                           {budget.isCompleted ? 'Yes' : 'No'}
                        </Badge>
                     } />
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

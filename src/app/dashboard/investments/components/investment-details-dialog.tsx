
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
import { useData } from '@/context/data-context';
import { useAssetPrices } from '@/context/asset-price-context';
import { Badge } from '@/components/ui/badge';
import { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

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
  const { userData } = useData();
  const { prices } = useAssetPrices();
  const currency = userData.userProfile?.currency || 'USD';
  
  const currentPrice = prices[investment.symbol] ?? investment.purchasePrice;
  const marketValue = investment.quantity * currentPrice;
  const purchaseValue = investment.quantity * investment.purchasePrice;
  const profitLoss = marketValue - purchaseValue;
  const profitLossPercent = purchaseValue > 0 ? (profitLoss / purchaseValue) * 100 : 0;
  const isProfit = profitLoss >= 0;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency,
    }).format(amount);
  };

  const formattedDate = new Date(investment.purchaseDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{investment.name} ({investment.symbol})</DialogTitle>
          <DialogDescription>
            Viewing details for investment ID: {investment.id}
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Table>
                <TableBody>
                    <DetailRow label="Type" value={<Badge variant={investment.type === 'stock' ? 'default' : investment.type === 'crypto' ? 'secondary' : 'outline'} className="capitalize">{investment.type}</Badge>} />
                    <DetailRow label="Quantity" value={investment.quantity} />
                    <DetailRow label="Purchase Date" value={formattedDate} />
                    <DetailRow label="Purchase Price" value={formatCurrency(investment.purchasePrice)} />
                    <DetailRow label="Purchase Value" value={formatCurrency(purchaseValue)} />
                    <DetailRow label="Reference price" value={prices[investment.symbol] == null ? 'Unavailable' : formatCurrency(currentPrice)} />
                    <DetailRow label="Market Value" value={prices[investment.symbol] == null ? 'Unavailable' : formatCurrency(marketValue)} />
                    <DetailRow label="Profit/Loss" value={prices[investment.symbol] == null || !purchaseValue ? 'Unavailable' :
                        <div className={`flex flex-col items-end ${isProfit ? 'text-green-600' : 'text-red-600'}`}>
                            <span className="font-medium">{formatCurrency(profitLoss)}</span>
                            <div className="flex items-center text-xs">
                                {isProfit ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                                {Math.abs(profitLossPercent).toFixed(2)}%
                            </div>
                        </div>
                    }/>
                </TableBody>
            </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

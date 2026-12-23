
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Investment } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { ArrowDown, ArrowUp, MoreHorizontal } from "lucide-react"
import { useData } from "@/context/data-context"
import { useAssetPrices } from "@/context/asset-price-context"
import { InvestmentDetailsDialog } from "./investment-details-dialog"
import { doc,updateDoc,deleteDoc } from 'firebase/firestore'
import {useFirebase} from '@/firebase'
import {toast} from '@/hooks/use-toast'

const TypeBadge: React.FC<{ type: 'stock' | 'crypto' | 'metal' }> = ({ type }) => {
    const variant = {
        stock: 'default',
        crypto: 'secondary',
        metal: 'outline'
    }[type] as "default" | "secondary" | "outline";

    return <Badge variant={variant} className="capitalize">{type}</Badge>
}

const MarketValueCell: React.FC<{ row: any }> = ({ row }) => {
    const { prices } = useAssetPrices();
    const investment = row.original as Investment;
    const currentPrice = prices[investment.symbol] ?? investment.purchasePrice;
    const marketValue = investment.quantity * currentPrice;

    const { userData } = useData();
    const currency = userData.userProfile?.currency || 'USD';
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
    }
    
    return <div className="font-medium">{prices[investment.symbol] == null ? 'Unavailable' : formatCurrency(marketValue)}</div>
}

const ProfitLossCell: React.FC<{ row: any }> = ({ row }) => {
    const { prices } = useAssetPrices();
    const investment = row.original as Investment;
    const currentPrice = prices[investment.symbol] ?? investment.purchasePrice;
    
    const purchaseValue = investment.quantity * investment.purchasePrice;
    const marketValue = investment.quantity * currentPrice;
    const profitLoss = marketValue - purchaseValue;
    const profitLossPercent = (profitLoss / purchaseValue) * 100;
    const isProfit = profitLoss >= 0;

    const { userData } = useData();
    const currency = userData.userProfile?.currency || 'USD';
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
    }

    if (prices[investment.symbol] == null || !purchaseValue) return <>—</>
    return (
        <div className={`flex flex-col items-end ${isProfit ? 'text-green-600' : 'text-red-600'}`}>
            <span className="font-medium">{formatCurrency(profitLoss)}</span>
            <div className="flex items-center text-xs">
                {isProfit ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                {Math.abs(profitLossPercent).toFixed(2)}%
            </div>
        </div>
    )
}

export const columns: ColumnDef<Investment>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
        <div>
            <div className="font-bold">{row.original.name}</div>
            <div className="text-sm text-muted-foreground">{row.original.symbol}</div>
        </div>
    )
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => <TypeBadge type={row.original.type} />,
    enableHiding: true,
  },
  {
    accessorKey: "quantity",
    header: "Quantity",
    enableHiding: true,
    cell: ({ row }) => <div className="hidden sm:table-cell">{row.original.quantity}</div>,
  },
  {
    accessorKey: "purchasePrice",
    header: () => <div className="text-right">Purchase Price</div>,
    enableHiding: true,
    cell: ({row}) => {
        const { userData } = useData();
        const currency = userData.userProfile?.currency || 'USD';
        const formatCurrency = (amount: number) => {
            return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
        }
        return <div className="text-right hidden md:table-cell">{formatCurrency(row.original.purchasePrice)}</div>
    }
  },
  {
    id: "marketValue",
    header: () => <div className="text-right">Market Value</div>,
    cell: MarketValueCell,
    enableHiding: true,
  },
  {
    id: "profitLoss",
    header: () => <div className="text-right">Profit/Loss</div>,
    cell: ProfitLossCell,
    enableHiding: true,
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const investment = row.original
      const {firestore,user}=useFirebase()
      const target=doc(firestore,'users',user!.uid,'investments',investment.id)
      const failed=()=>toast({title:'Investment update failed',variant:'destructive'})
 
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Open menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => navigator.clipboard.writeText(investment.id)}
            >
              Copy investment ID
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <InvestmentDetailsDialog investment={investment}>
              <DropdownMenuItem onSelect={(e) => e.preventDefault()}>View Details</DropdownMenuItem>
            </InvestmentDetailsDialog>
            <DropdownMenuItem onSelect={()=>{
              const quantity=prompt('Quantity',String(investment.quantity))
              if(quantity===null)return
              const purchasePrice=prompt('Purchase price per unit',String(investment.purchasePrice))
              if(purchasePrice===null)return
              if(![quantity,purchasePrice].every(v=>Number.isFinite(+v)&&+v>0))return alert('Enter positive values.')
              void updateDoc(target,{quantity:+quantity,purchasePrice:+purchasePrice}).catch(failed)
            }}>Edit quantity and cost</DropdownMenuItem>
            <DropdownMenuItem className="text-red-500" onSelect={()=>{if(confirm(`Remove ${investment.symbol}?`))void deleteDoc(target).catch(failed)}}>Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

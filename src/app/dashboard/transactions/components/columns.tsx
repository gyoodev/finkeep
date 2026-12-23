
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Transaction } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { MoreHorizontal } from "lucide-react"
import { useData } from "@/context/data-context"
import { TransactionDetailsDialog } from "./transaction-details-dialog"
import {useWorkspace} from '../../workspace'
import {parseISO} from 'date-fns'

const CurrencyCell: React.FC<{ row: any }> = ({ row }) => {
    const { userData } = useData();
    const currency = userData.userProfile?.currency || 'USD';

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
        }).format(amount);
    };
    
    const amount = parseFloat(row.getValue("amount"));
    const type: "Income" | "Expense" = row.getValue("type");
    const formatted = formatCurrency(amount);

    return <div className={`text-right font-medium ${type === 'Income' ? 'text-green-600' : 'text-foreground'}`}>
        {type === "Income" ? `+${formatted}` : `-${formatted}`}
    </div>
}
  

export const columns: ColumnDef<Transaction>[] = [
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
    accessorKey: "description",
    header: "Description",
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => {
      const type: "Income" | "Expense" = row.getValue("type")
      return <Badge variant={type === 'Income' ? 'default' : 'secondary'} className={type === 'Income' ? 'bg-green-100 text-green-800' : ''}>{type}</Badge>
    }
  },
  {
    accessorKey: "date",
    header: "Date",
    cell: ({ row }) => {
        const date = parseISO(row.getValue("date"))
        return new Intl.DateTimeFormat('en-US').format(date)
    }
  },
  {
    accessorKey: "amount",
    header: () => <div className="text-right">Amount</div>,
    cell: CurrencyCell
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const transaction = row.original
      const {edit,write}=useWorkspace()
 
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
              onClick={() => navigator.clipboard.writeText(transaction.id)}
            >
              Copy transaction ID
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <TransactionDetailsDialog transaction={transaction}>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>View details</DropdownMenuItem>
            </TransactionDetailsDialog>
            <DropdownMenuItem onSelect={()=>edit(transaction)}>Edit transaction</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={()=>{if(confirm("Remove transaction?"))write([transaction],true)}} className="text-red-500">Delete transaction</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

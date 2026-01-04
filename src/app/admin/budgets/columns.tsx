
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Budget } from "@/lib/types"
import { Checkbox } from "@/components/ui/checkbox"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { BudgetDetailsDialog } from "./budget-details-dialog"
import { BudgetActions } from "./budget-actions"

const CurrencyCell: React.FC<{ row: any, columnId: string }> = ({ row, columnId }) => {
    // Admin view might not have specific user currency context, default to USD
    const amount = parseFloat(row.getValue(columnId));
    const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    return <div className="text-right font-medium">{formatted}</div>
}
  

export const columns: ColumnDef<Budget>[] = [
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
    accessorKey: "category",
    header: "Category",
  },
  {
    accessorKey: "userId",
    header: "User ID",
  },
  {
    accessorKey: "allocated",
    header: () => <div className="text-right">Allocated</div>,
    cell: ({row}) => <CurrencyCell row={row} columnId="allocated" />
  },
  {
    accessorKey: "spent",
    header: () => <div className="text-right">Spent</div>,
    cell: ({row}) => <CurrencyCell row={row} columnId="spent" />
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const budget = row.original
 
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
              onClick={() => navigator.clipboard.writeText(budget.id)}
            >
              Copy budget ID
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <BudgetDetailsDialog budget={budget}>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>View Details</DropdownMenuItem>
            </BudgetDetailsDialog>
            <BudgetActions budget={budget} />
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

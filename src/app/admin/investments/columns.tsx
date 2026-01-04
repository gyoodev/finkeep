
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Investment } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InvestmentDetailsDialog } from "./investment-details-dialog"
import { InvestmentActions } from "./investment-actions"

const CurrencyCell: React.FC<{ row: any, columnId: string }> = ({ row, columnId }) => {
    // Admin view might not have specific user currency context, default to USD
    const amount = parseFloat(row.getValue(columnId));
    const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    return <div className="text-right font-medium">{formatted}</div>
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
  },
  {
    accessorKey: "userId",
    header: "User ID",
  },
  {
    accessorKey: "type",
    header: "Type",
    cell: ({ row }) => {
      const type: string = row.getValue("type")
      return <Badge className="capitalize">{type}</Badge>
    }
  },
  {
    accessorKey: "quantity",
    header: () => <div className="text-right">Quantity</div>,
    cell: ({ row }) => <div className="text-right">{row.getValue("quantity")}</div>,
  },
  {
    accessorKey: "purchasePrice",
    header: () => <div className="text-right">Purchase Price</div>,
    cell: ({row}) => <CurrencyCell row={row} columnId="purchasePrice" />
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const investment = row.original
 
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
            <InvestmentActions investment={investment} />
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

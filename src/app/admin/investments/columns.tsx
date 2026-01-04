
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Investment } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"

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
]

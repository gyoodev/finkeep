
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Budget } from "@/lib/types"
import { Checkbox } from "@/components/ui/checkbox"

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
]

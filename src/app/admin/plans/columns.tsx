
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { Plan } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PlanSheet } from "./plan-sheet"
import { PlanActions } from "./plan-actions"

const PriceCell: React.FC<{ row: any }> = ({ row }) => {
    const price = parseFloat(row.getValue("price"));
    const formatted = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
    return <div className="font-medium">{price === 0 ? "Free" : formatted}</div>
}

export const columns: ColumnDef<Plan>[] = [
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
    cell: ({ row }) => {
        const isPopular = row.original.isPopular;
        return (
            <div className="flex items-center gap-2">
                <span className="font-medium">{row.getValue("name")}</span>
                {isPopular && <Badge>Popular</Badge>}
            </div>
        )
    }
  },
  {
    accessorKey: "price",
    header: "Price",
    cell: PriceCell
  },
  {
    accessorKey: "description",
    header: "Description",
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const plan = row.original
 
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
              onClick={() => navigator.clipboard.writeText(plan.id)}
            >
              Copy plan ID
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <PlanSheet plan={plan}>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>Edit plan</DropdownMenuItem>
            </PlanSheet>
            <PlanActions plan={plan} />
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

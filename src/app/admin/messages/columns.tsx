
"use client"

import { ColumnDef } from "@tanstack/react-table"
import type { ContactMessage } from "@/lib/types"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { MoreHorizontal } from "lucide-react"
import { MessageDetailsDialog } from "./message-details-dialog"
import { MessageActions } from "./message-actions"

export const columns: ColumnDef<ContactMessage>[] = [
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
    accessorKey: "email",
    header: "Email",
  },
  {
    accessorKey: "message",
    header: "Message",
    cell: ({ row }) => {
        const message: string = row.getValue("message")
        return <div className="truncate max-w-[300px]">{message}</div>
    }
  },
  {
    accessorKey: "createdAt",
    header: "Submitted At",
    cell: ({ row }) => {
        const date = row.original.createdAt ? new Date(row.original.createdAt) : null;
        return date ? date.toLocaleString() : 'N/A';
    }
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const message = row.original
 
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
              onClick={() => navigator.clipboard.writeText(message.id)}
            >
              Copy message ID
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <MessageDetailsDialog message={message}>
                <DropdownMenuItem onSelect={(e) => e.preventDefault()}>View message</DropdownMenuItem>
            </MessageDetailsDialog>
            <MessageActions message={message} />
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]

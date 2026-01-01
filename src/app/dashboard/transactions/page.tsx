import { transactions } from "@/lib/data"
import { columns } from "./components/columns"
import { DataTable } from "./components/data-table"

export default async function TransactionsPage() {
  return (
    <div className="space-y-6">
       <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="text-muted-foreground">
          View and manage your income and expenses.
        </p>
      </div>
      <DataTable columns={columns} data={transactions} />
    </div>
  )
}

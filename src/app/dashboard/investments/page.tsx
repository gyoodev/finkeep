'use client';
import { columns } from "./components/columns"
import { DataTable } from "./components/data-table"
import { useData } from "@/context/data-context";
import { ToolGate } from '@/components/tool-gate';
import { useMemo } from "react";

export default function InvestmentsPage() {
  const { userData, isLoading } = useData();

  const investments = useMemo(() => {
    if (!userData.investments) return [];
    return [...userData.investments].sort((a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime());
  }, [userData.investments]);

  return (
    <ToolGate tool="investments">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Investments</h1>
          <p className="text-muted-foreground">
            Reference prices are manually maintained and may be stale. Check currency and price before making decisions.
          </p>
        </div>
        <DataTable columns={columns} data={investments ?? []} isLoading={isLoading} />
      </div>
    </ToolGate>
  )
}

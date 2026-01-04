
'use client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Package } from "lucide-react";

export default function AdminPaymentsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Payment History</h1>
                <p className="text-muted-foreground">
                    Review all payments processed through the system.
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Payments</CardTitle>
                    <CardDescription>
                        This section is under development.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center h-48 gap-2 text-center">
                    <Package className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                        Functionality for viewing payment history will be implemented here.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

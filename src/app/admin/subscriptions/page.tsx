
'use client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Repeat } from "lucide-react";

export default function AdminSubscriptionsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Subscriptions</h1>
                <p className="text-muted-foreground">
                    View and manage all user subscriptions.
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Subscriptions</CardTitle>
                    <CardDescription>
                        This section is under development.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center h-48 gap-2 text-center">
                    <Repeat className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                        Functionality for managing subscriptions will be implemented here.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

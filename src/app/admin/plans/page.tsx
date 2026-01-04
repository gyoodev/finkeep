
'use client';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { FileText } from "lucide-react";

export default function AdminPlansPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Manage Plans</h1>
                <p className="text-muted-foreground">
                    View, create, and edit subscription plans.
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Plans</CardTitle>
                    <CardDescription>
                        This section is under development.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center h-48 gap-2 text-center">
                    <FileText className="h-12 w-12 text-muted-foreground" />
                    <p className="text-muted-foreground">
                        Functionality for managing plans will be implemented here.
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}

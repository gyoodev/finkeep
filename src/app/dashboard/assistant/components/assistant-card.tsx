import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ReactNode } from "react";

interface AssistantCardProps {
    title: string;
    description: string;
    icon: ReactNode;
    children: ReactNode;
}

export function AssistantCard({ title, description, icon, children }: AssistantCardProps) {
    return (
        <Card>
            <CardHeader>
                <div className="flex items-start gap-4">
                    <div className="p-2 bg-muted rounded-full">
                       {icon}
                    </div>
                    <div>
                        <CardTitle>{title}</CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {children}
            </CardContent>
        </Card>
    )
}

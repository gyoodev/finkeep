
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, MessageSquare } from 'lucide-react';
import Link from 'next/link';

export default function AdminPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Admin Dashboard</h1>
                <p className="text-muted-foreground">
                    Welcome to the admin control center.
                </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                 <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle>Users</CardTitle>
                            <Users className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <CardDescription>
                            Manage all registered users in the application.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                       <Link href="/admin/users" className="text-sm font-medium text-primary hover:underline">
                         View Users
                       </Link>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle>Messages</CardTitle>
                            <MessageSquare className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <CardDescription>
                            View messages from the contact form.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                       <Link href="/admin/messages" className="text-sm font-medium text-primary hover:underline">
                         View Messages
                       </Link>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

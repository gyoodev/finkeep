
'use client';

import { useLiveDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import type { UserProfile } from '@/lib/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

function UserProfileDetail({ label, value }: { label: string; value: string | number | undefined | null }) {
    return (
        <div>
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="text-lg">{value || '-'}</p>
        </div>
    )
}


export default function AdminUserProfilePage() {
  const params = useParams();
  const userId = params.userId as string;
  const firestore = useFirestore();

  const userProfileRef = useMemoFirebase(() => {
    if (!userId || !firestore) return null;
    return doc(firestore, 'users', userId);
  }, [firestore, userId]);

  const { data: user, isLoading } = useLiveDoc<UserProfile>(userProfileRef);

  if (isLoading || !user) {
    return (
        <div className="space-y-6">
            <div className="flex items-center space-x-4">
                <Skeleton className="h-24 w-24 rounded-full" />
                <div className="space-y-2">
                    <Skeleton className="h-8 w-48" />
                    <Skeleton className="h-6 w-64" />
                </div>
            </div>
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/3" />
                </CardHeader>
                <CardContent className="grid gap-6 md:grid-cols-2">
                   <Skeleton className="h-12 w-full" />
                   <Skeleton className="h-12 w-full" />
                   <Skeleton className="h-12 w-full" />
                   <Skeleton className="h-12 w-full" />
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="space-y-6">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Avatar className="h-24 w-24 border">
                <AvatarImage src={`https://avatar.vercel.sh/${user.email}.png`} alt={user.name} />
                <AvatarFallback>{user.name?.charAt(0)}</AvatarFallback>
            </Avatar>
            <div>
                <div className="flex items-center gap-2">
                    <h1 className="text-2xl md:text-3xl font-bold">{user.name}</h1>
                    <Badge variant={user.isAdmin ? 'default' : 'secondary'}>{user.isAdmin ? "Admin" : "User"}</Badge>
                </div>
                <p className="text-muted-foreground">{user.email}</p>
            </div>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Financial Profile</CardTitle>
                <CardDescription>An overview of the user's financial information.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
                <UserProfileDetail label="Monthly Salary" value={`${user.monthlySalary} ${user.currency}`} />
                <UserProfileDetail label="Risk Tolerance" value={user.riskTolerance} />
                <div className="md:col-span-2">
                    <UserProfileDetail label="Financial Goals" value={user.financialGoals} />
                </div>
            </CardContent>
        </Card>
    </div>
  );
}

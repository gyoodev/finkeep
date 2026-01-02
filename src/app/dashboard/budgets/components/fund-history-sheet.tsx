
"use client"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useFirebase, useUser, useLiveCollection, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy } from "firebase/firestore";
import type { Budget, FundHistory } from "@/lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { DatabaseZap } from "lucide-react";
import { useData } from "@/context/data-context";

interface FundHistorySheetProps {
    budget: Budget;
    children: React.ReactNode;
}

export function FundHistorySheet({ budget, children }: FundHistorySheetProps) {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { userData } = useData();
    const currency = userData.userProfile?.currency || 'USD';

    const fundHistoryQuery = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return query(
            collection(firestore, "users", user.uid, "budgets", budget.id, "fundHistory"),
            orderBy("date", "desc")
        );
    }, [user, firestore, budget.id]);

    const { data: history, isLoading } = useLiveCollection<FundHistory>(fundHistoryQuery);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
        }).format(amount);
    };

     const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    }

    return (
        <Sheet>
            <SheetTrigger asChild>
                {children}
            </SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Fund History: {budget.category}</SheetTitle>
                    <SheetDescription>
                        A log of all funds added to this budget.
                    </SheetDescription>
                </SheetHeader>
                <ScrollArea className="h-[calc(100%-4rem)] mt-4">
                    <div className="space-y-4 pr-6">
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <Skeleton key={i} className="h-12 w-full" />
                            ))
                        ) : !history || history.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground">
                                <DatabaseZap className="h-8 w-8 mb-2" />
                                <p>No fund history found.</p>
                            </div>
                        ) : (
                            history.map(entry => (
                                <div key={entry.id} className="flex justify-between items-center p-3 bg-muted/50 rounded-md">
                                    <div className="text-sm">
                                        <p className="font-medium">Funds Added</p>
                                        <p className="text-xs text-muted-foreground">{formatDate(entry.date)}</p>
                                    </div>
                                    <p className="font-semibold text-green-600">
                                        +{formatCurrency(entry.amount)}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>
                </ScrollArea>
            </SheetContent>
        </Sheet>
    );
}



'use client';

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Loader2, DatabaseZap } from "lucide-react";
import { useLiveCollection, useFirestore, useMemoFirebase } from "@/firebase";
import type { Plan } from "@/lib/types";
import { collection, query, orderBy } from "firebase/firestore";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function PricingPage() {
  const firestore = useFirestore();

  const plansQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, "plans"), orderBy("price", "asc"));
  }, [firestore]);

  const { data: plans, isLoading } = useLiveCollection<Plan>(plansQuery);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Pricing Plans</h1>
        <p className="text-muted-foreground">
          Choose the plan that's right for you and your financial goals.
        </p>
      </div>
      
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : plans && plans.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((tier) => (
            <Card key={tier.name} className={`flex flex-col ${tier.isPopular ? 'border-primary' : ''}`}>
              <CardHeader>
                <CardTitle>{tier.name}</CardTitle>
                <CardDescription>{tier.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-grow space-y-6">
                <div className="text-4xl font-bold">
                  ${tier.price} <span className="text-sm font-normal text-muted-foreground">/ month</span>
                </div>
                <ul className="space-y-3">
                  {tier.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <Check className="h-5 w-5 text-green-500" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button className="w-full" variant={tier.isPopular ? 'default' : 'outline'}>
                  {tier.price === 0 ? "Get Started" : `Upgrade to ${tier.name}`}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Alert>
          <DatabaseZap className="h-4 w-4" />
          <AlertTitle>No Plans Found</AlertTitle>
          <AlertDescription>
            There are currently no pricing plans available. Please check back later.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}


'use client';

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

const tiers = [
  {
    name: "Free",
    price: "$0",
    description: "Get started with the basics of financial tracking.",
    features: [
      "Track up to 50 transactions",
      "Create 2 budgets",
      "Basic analytics",
      "Email support",
    ],
    cta: "Get Started",
  },
  {
    name: "Pro",
    price: "$9.99",
    description: "For users who want to take full control of their finances.",
    features: [
      "Unlimited transactions",
      "Unlimited budgets",
      "Advanced analytics & reports",
      "AI financial assistant",
      "Priority email support",
    ],
    cta: "Upgrade to Pro",
    popular: true,
  },
  {
    name: "Business",
    price: "$29.99",
    description: "For small businesses and power users.",
    features: [
      "All Pro features",
      "Multi-user access",
      "Invoice integration",
      "Dedicated account manager",
      "24/7 phone support",
    ],
    cta: "Contact Sales",
  },
];

export default function PricingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Pricing Plans</h1>
        <p className="text-muted-foreground">
          Choose the plan that's right for you and your financial goals.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {tiers.map((tier) => (
          <Card key={tier.name} className={`flex flex-col ${tier.popular ? 'border-primary' : ''}`}>
            <CardHeader>
              <CardTitle>{tier.name}</CardTitle>
              <CardDescription>{tier.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex-grow space-y-6">
              <div className="text-4xl font-bold">
                {tier.price} <span className="text-sm font-normal text-muted-foreground">/ month</span>
              </div>
              <ul className="space-y-3">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <Check className="h-5 w-5 text-green-500" />
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button className="w-full" variant={tier.popular ? 'default' : 'outline'}>
                {tier.cta}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

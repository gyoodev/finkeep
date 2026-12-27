'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useFirestore } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { Plan } from '@/lib/types';
import { Trash } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  applyPlanPromotion,
  normalizePlanTier,
  normalizePromoPercent,
  resolvePlanPricing,
} from '@/lib/plans';
import { useAdminWrite } from '../admin-data';

const planFormSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters.'),
    description: z.string().min(10, 'Description must be at least 10 characters.'),
    tier: z.enum(['free', 'pro', 'ultra']),
    interval: z.enum(['month', 'year']),
    priceMonthly: z.coerce.number().min(0, 'Monthly price cannot be negative.'),
    priceYearly: z.coerce.number().min(0, 'Yearly price cannot be negative.'),
    promoEnabled: z.boolean(),
    promoPercent: z.coerce
      .number()
      .min(0, 'Promotion cannot be negative.')
      .max(100, 'Promotion cannot exceed 100%.'),
    features: z
      .array(z.object({ value: z.string().min(1, 'Feature cannot be empty.') }))
      .min(1, 'At least one feature is required.'),
    isPopular: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.promoEnabled && data.promoPercent <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['promoPercent'],
        message: 'Enter a promotion between 1% and 100%.',
      });
    }
    if (data.tier !== 'free') {
      if (data.priceMonthly <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['priceMonthly'],
          message: 'Enter a positive monthly price for a paid plan.',
        });
      }
      if (data.priceYearly <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['priceYearly'],
          message: 'Enter a positive yearly price for a paid plan.',
        });
      }
    }
  });

type PlanFormValues = z.infer<typeof planFormSchema>;

interface PlanSheetProps {
  plan?: Plan;
  children: React.ReactNode;
}

function priceLabel(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  return `$${Math.round(value * 100) / 100}`;
}

export function PlanSheet({ plan, children }: PlanSheetProps) {
  const write = useAdminWrite();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: {
      name: '',
      description: '',
      tier: 'free',
      interval: 'month',
      priceMonthly: 0,
      priceYearly: 0,
      promoEnabled: false,
      promoPercent: 0,
      features: [{ value: '' }],
      isPopular: false,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'features',
  });

  useEffect(() => {
    if (isOpen && plan) {
      const tier =
        normalizePlanTier(plan.tier) ?? normalizePlanTier(plan.name) ?? 'free';
      const pricing = resolvePlanPricing(plan, tier);
      form.reset({
        name: plan.name,
        description: plan.description,
        tier,
        interval: pricing.interval,
        priceMonthly: pricing.priceMonthly,
        priceYearly: pricing.priceYearly,
        promoEnabled: pricing.promoEnabled,
        promoPercent: pricing.promoPercent,
        features: plan.features.map((f) => ({ value: f })),
        isPopular: plan.isPopular,
      });
    } else if (!isOpen) {
      form.reset();
    }
  }, [isOpen, plan, form]);

  const promoEnabled = form.watch('promoEnabled');
  const previewInterval = form.watch('interval');
  const previewMonthly = Number(form.watch('priceMonthly')) || 0;
  const previewYearly = Number(form.watch('priceYearly')) || 0;
  const previewPercent = Number(form.watch('promoPercent')) || 0;
  const previewList = previewInterval === 'year' ? previewYearly : previewMonthly;
  const previewFinal = applyPlanPromotion(previewList, promoEnabled, previewPercent);

  async function onSubmit(data: PlanFormValues) {
    if (!firestore) return;

    const promoPercent = normalizePromoPercent(data.promoPercent);
    const priceMonthly = data.tier === 'free' ? 0 : Math.round(data.priceMonthly * 100) / 100;
    const priceYearly = data.tier === 'free' ? 0 : Math.round(data.priceYearly * 100) / 100;
    const activePrice = data.interval === 'year' ? priceYearly : priceMonthly;
    const planData = {
      name: data.name.trim(),
      description: data.description.trim(),
      tier: data.tier,
      price: activePrice,
      priceMonthly,
      priceYearly,
      interval: data.interval,
      promoEnabled: data.promoEnabled,
      promoPercent,
      billingModel: 'one-time' as const,
      features: data.features.map((f) => f.value),
      isPopular: data.isPopular,
    };

    try {
      if (plan) {
        // Update existing plan
        const planRef = doc(firestore, 'plans', plan.id);
        await write('Plan updated', [{ ref: planRef, op: 'update', fields: planData }]);
        toast({
          title: 'Plan Updated',
          description: `The "${data.name}" plan has been updated.`,
        });
      } else {
        // Create new plan
        const plansRef = collection(firestore, 'plans');
        await write('Plan created', [{ ref: doc(plansRef), op: 'set', fields: planData }]);
        toast({
          title: 'Plan Created',
          description: `The "${data.name}" plan has been created.`,
        });
      }
      form.reset();
      setIsOpen(false);
    } catch (error) {
      console.error('Error saving plan:', error);
      toast({
        title: `Failed to ${plan ? 'Update' : 'Create'} Plan`,
        description: 'There was an error saving the plan. Please try again.',
        variant: 'destructive',
      });
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg flex flex-col">
        <SheetHeader>
          <SheetTitle>{plan ? 'Edit Plan' : 'Create New Plan'}</SheetTitle>
          <SheetDescription>
            {plan
              ? 'Update the public pricing card, access period, prices and promotion. Saved prices and promotions set the PayPal order amount.'
              : 'Fill in the details for the new plan.'}
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-grow overflow-hidden">
            <ScrollArea className="flex-grow pr-6">
              <div className="space-y-4 py-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Ultra" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan tier</FormLabel>
                      <FormControl>
                        <select className="field" {...field}>
                          <option value="free">Free</option>
                          <option value="pro">Pro</option>
                          <option value="ultra">Ultra</option>
                        </select>
                      </FormControl>
                      <p className="hint">
                        Match this card to a FinKeep tier. Checkout is charged separately by PayPal.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="A short description of the plan." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="rounded-xl border p-4 space-y-4">
                  <div>
                    <h3 className="font-semibold">Subscription period</h3>
                    <p className="hint">
                      One-time payment grants access for the selected period. The active period&apos;s
                      price is used on the pricing page and when setting new expiry dates.
                    </p>
                  </div>
                  <FormField
                    control={form.control}
                    name="interval"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Access period</FormLabel>
                        <FormControl>
                          <select className="field" {...field}>
                            <option value="month">Monthly · 1 month access</option>
                            <option value="year">Yearly · 12 months access</option>
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="priceMonthly"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Monthly price (USD)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step=".01"
                              min="0"
                              placeholder="14.99"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="priceYearly"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Yearly price (USD)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step=".01"
                              min="0"
                              placeholder="149.90"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="rounded-xl border p-4 space-y-4">
                  <FormField
                    control={form.control}
                    name="promoEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between gap-4">
                        <div className="space-y-1">
                          <FormLabel>Price promotion</FormLabel>
                          <p className="hint">
                            Show a discounted price on the pricing page for the active period.
                          </p>
                          <FormMessage />
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="promoPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Promotion percentage</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step=".01"
                            min="0"
                            max="100"
                            placeholder="20"
                            disabled={!promoEnabled}
                            {...field}
                          />
                        </FormControl>
                        <p className="hint">
                          Active price: {priceLabel(previewList)}
                          {promoEnabled && previewPercent > 0
                            ? ` · Promotional price: ${priceLabel(previewFinal)} (${normalizePromoPercent(previewPercent)}% off)`
                            : ' · Promotion off'}
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div>
                  <FormLabel>Features</FormLabel>
                  <div className="space-y-2 mt-2">
                    {fields.map((field, index) => (
                      <FormField
                        key={field.id}
                        control={form.control}
                        name={`features.${index}.value`}
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center gap-2">
                              <FormControl>
                                <Input placeholder="e.g. Unlimited transactions" {...field} />
                              </FormControl>
                              <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                                <Trash className="h-4 w-4" />
                              </Button>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => append({ value: '' })}
                  >
                    Add Feature
                  </Button>
                </div>
                <FormField
                  control={form.control}
                  name="isPopular"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                      <div className="space-y-0.5">
                        <FormLabel>Mark as Popular</FormLabel>
                        <FormMessage />
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
            <SheetFooter className="pt-4">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Save Plan'}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}

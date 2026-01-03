"use client"
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AreaChart, CalendarIcon, PlusCircle } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useFirebase, useUser, addDocumentNonBlocking } from "@/firebase";
import { collection } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { useAssetPrices } from "@/context/asset-price-context";

const investmentFormSchema = z.object({
    type: z.enum(["stock", "crypto", "metal"]),
    symbol: z.string().min(1, "Please select an asset."),
    quantity: z.coerce.number().positive("Quantity must be a positive number."),
    purchasePrice: z.coerce.number().positive("Purchase price must be a positive number."),
    purchaseDate: z.date(),
});

type InvestmentFormValues = z.infer<typeof investmentFormSchema>;

export function AddInvestmentSheet() {
    const { firestore } = useFirebase();
    const { user } = useUser();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);
    const { assets } = useAssetPrices();

    const form = useForm<InvestmentFormValues>({
        resolver: zodResolver(investmentFormSchema),
        defaultValues: {
            type: "stock",
            symbol: "",
            quantity: 0,
            purchasePrice: 0,
            purchaseDate: new Date(),
        },
    });

    const investmentType = form.watch("type");
    const filteredAssets = assets.filter(asset => asset.type === investmentType);

    async function onSubmit(data: InvestmentFormValues) {
        if (!user) {
            toast({ title: "Error", description: "You must be logged in to add an investment.", variant: "destructive" });
            return;
        }
        
        const selectedAsset = assets.find(a => a.symbol === data.symbol);
        if (!selectedAsset) {
            toast({ title: "Error", description: "Invalid asset selected.", variant: "destructive" });
            return;
        }

        const investmentData = {
            ...data,
            name: selectedAsset.name,
            purchaseDate: data.purchaseDate.toISOString(),
            userId: user.uid
        };

        try {
            const investmentsRef = collection(firestore, "users", user.uid, "investments");
            await addDocumentNonBlocking(investmentsRef, investmentData);

            toast({
                title: "Investment Added",
                description: "Your new investment has been saved successfully.",
            });
            form.reset();
            setIsOpen(false);
        } catch (error) {
            console.error("Error adding investment: ", error)
            toast({
                title: "Failed to Add Investment",
                description: "There was an error saving your investment. Please try again.",
                variant: "destructive"
            });
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) form.reset();
        }}>
            <SheetTrigger asChild>
                <Button size="sm" className="ml-auto gap-1">
                    <PlusCircle className="h-4 w-4" />
                    Add Investment
                </Button>
            </SheetTrigger>
            <SheetContent>
                <SheetHeader>
                    <SheetTitle>Add a New Investment</SheetTitle>
                    <SheetDescription>
                        Select an asset and enter your purchase details.
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Type</FormLabel>
                                    <Select onValueChange={(value) => {
                                        field.onChange(value);
                                        form.setValue('symbol', ''); // Reset symbol on type change
                                    }} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="stock">Stock</SelectItem>
                                            <SelectItem value="crypto">Crypto</SelectItem>
                                            <SelectItem value="metal">Metal</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="symbol"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Asset</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select an asset" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            {filteredAssets.map(asset => (
                                                <SelectItem key={asset.symbol} value={asset.symbol}>{asset.name} ({asset.symbol})</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="quantity"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Quantity</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="0.00" {...field} step="any" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="purchasePrice"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Purchase Price (per unit)</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="0.00" {...field} step="any" />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="purchaseDate"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <FormLabel>Purchase Date</FormLabel>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <FormControl>
                                                <Button
                                                    variant={"outline"}
                                                    className={cn(
                                                        "w-full pl-3 text-left font-normal",
                                                        !field.value && "text-muted-foreground"
                                                    )}
                                                >
                                                    {field.value ? (
                                                        format(field.value, "PPP")
                                                    ) : (
                                                        <span>Pick a date</span>
                                                    )}
                                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                                </Button>
                                            </FormControl>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0" align="start">
                                            <Calendar
                                                mode="single"
                                                selected={field.value}
                                                onSelect={field.onChange}
                                                initialFocus
                                                disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                                            />
                                        </PopoverContent>
                                    </Popover>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <SheetFooter>
                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? "Saving..." : "Save Investment"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}

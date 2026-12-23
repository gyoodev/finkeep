"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
  } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { useEffect } from "react"
import { currencies } from "@/lib/currencies"
import { phoneCodes } from "@/lib/phone-codes"
import { Skeleton } from "@/components/ui/skeleton"
import { useData } from "@/context/data-context"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { Check, ChevronsUpDown, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useFirebase, updateDocumentNonBlocking } from "@/firebase"
import { doc } from "firebase/firestore"

const profileFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  email: z.string().email(),
  phoneCountryCode: z.string().optional().transform(e => e === "" ? null : e),
  phoneNumber: z.string().optional().transform(e => e === "" ? null : e),
  currency: z.string(),
  monthlySalary: z.coerce.number().optional(),
  riskTolerance: z.enum(["Low", "Medium", "High"]),
}).refine(data => {
    if (data.phoneCountryCode && data.phoneNumber) {
        const country = phoneCodes.find(c => c.value === data.phoneCountryCode);
        if (country) {
            const phoneLength = data.phoneNumber.replace(/\D/g, '').length;
            return phoneLength >= country.min && phoneLength <= country.max;
        }
    }
    if (!data.phoneCountryCode && !data.phoneNumber) {
        return true;
    }
    if (data.phoneCountryCode && !data.phoneNumber) {
        return true; // Allow just country code
    }
    return true;
}, {
    message: "Phone number does not match the required length for the selected country.",
    path: ["phoneNumber"],
});

type ProfileFormValues = z.infer<typeof profileFormSchema>

export function ProfileForm() {
  const { toast } = useToast()
  const { userData, isLoading: isDataLoading } = useData();
  const { firestore, user } = useFirebase();
  const userProfile = userData.userProfile;
  const [openCombobox, setOpenCombobox] = useState(false)

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    values: {
      name: userProfile?.name || '',
      email: userProfile?.email || '',
      phoneCountryCode: userProfile?.phoneCountryCode || '+1',
      phoneNumber: userProfile?.phoneNumber || '',
      currency: userProfile?.currency || 'USD',
      monthlySalary: userProfile?.monthlySalary || 0,
      riskTolerance: userProfile?.riskTolerance || 'Medium',
    },
    mode: "onChange",
  })

  function onSubmit(data: ProfileFormValues) {
    if(userProfile?.currency&&data.currency!==userProfile.currency&&
      (userData.transactions.length||userData.items.length||userData.investments.length||userData.budgets.length)){
      toast({title:'Base currency is locked while financial records exist. Add a foreign currency account instead.',variant:'destructive'})
      return
    }
    if (!user || !firestore) {
        toast({
            title: "Connection not ready",
            description: "Please wait a moment and try again.",
            variant: "destructive",
        });
        return;
    }

    try {
        const userProfileRef = doc(firestore, 'users', user.uid);
        
        const updateData: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) {
                updateData[key] = value;
            }
        }
        
        if (Object.keys(updateData).length > 0) {
            updateDocumentNonBlocking(userProfileRef, updateData);
        }

        toast({
            title: 'Profile Updated',
            description: 'Your financial profile has been saved successfully.',
        });
    } catch (error) {
        console.error('Error submitting profile:', error);
        toast({
            title: 'Update Failed',
            description: error instanceof Error ? error.message : "There was an error updating your profile.",
            variant: 'destructive',
        });
    }
  }


  const copyUidToClipboard = () => {
    if (userProfile) {
        navigator.clipboard.writeText(userProfile.id);
        toast({
            title: "Copied to clipboard!",
            description: "Your User ID has been copied.",
        });
    }
  }

  if (isDataLoading || !userProfile) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Your Profile</CardTitle>
                <CardDescription>Manage your personal and financial information.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
                 <Skeleton className="h-24 w-24 rounded-full" />
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                 </div>
                <Skeleton className="h-10 w-32" />
            </CardContent>
        </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div>
                <CardTitle>Your Profile</CardTitle>
                <CardDescription>Manage your personal and financial information.</CardDescription>
            </div>
            {userProfile && (
            <div className="flex flex-col items-center gap-2 mt-4 sm:mt-0">
                <Badge variant={userProfile.role === 'admin' ? 'default' : 'secondary'} className="capitalize">
                    {userProfile.role}
                </Badge>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">UID:</span>
                    <Badge variant="outline" className="flex items-center gap-2">
                        <span className="font-mono text-xs">{userProfile.id}</span>
                        <Copy className="h-3 w-3 cursor-pointer" onClick={copyUidToClipboard} />
                    </Badge>
                </div>
            </div>
            )}
        </div>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {userProfile && (
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20">
                  <AvatarFallback>{userProfile.name?.charAt(0)}</AvatarFallback>
                </Avatar>
                <p className="text-sm text-muted-foreground">Avatars are based on your initials. Change your name to update your avatar.</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                            <Input placeholder="Your name" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                            <Input type="email" placeholder="your.email@example.com" {...field} readOnly />
                        </FormControl>
                         <FormDescription>
                            Email cannot be changed.
                        </FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <div className="flex gap-2">
                        <FormField
                            control={form.control}
                            name="phoneCountryCode"
                            render={({ field }) => (
                                <FormItem className="flex flex-col">
                                    <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                                    <PopoverTrigger asChild>
                                        <FormControl>
                                        <Button
                                            variant="outline"
                                            role="combobox"
                                            className={cn(
                                            "w-[150px] justify-between",
                                            !field.value && "text-muted-foreground"
                                            )}
                                        >
                                            {field.value
                                            ? phoneCodes.find(
                                                (code) => code.value === field.value
                                                )?.label
                                            : "Select code"}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                        </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-[200px] p-0">
                                        <Command>
                                        <CommandInput placeholder="Search country..." />
                                        <CommandList>
                                            <CommandEmpty>No country found.</CommandEmpty>
                                            <CommandGroup>
                                            {phoneCodes.map((code, index) => (
                                                <CommandItem
                                                value={code.label}
                                                key={`${code.value}-${index}`}
                                                onSelect={(currentValue) => {
                                                    const selectedCode = phoneCodes.find(c => c.label.toLowerCase() === currentValue.toLowerCase());
                                                    if (selectedCode) {
                                                        form.setValue("phoneCountryCode", selectedCode.value)
                                                    }
                                                    setOpenCombobox(false)
                                                }}
                                                >
                                                <Check
                                                    className={cn(
                                                    "mr-2 h-4 w-4",
                                                    code.value === field.value
                                                        ? "opacity-100"
                                                        : "opacity-0"
                                                    )}
                                                />
                                                {code.label}
                                                </CommandItem>
                                            ))}
                                            </CommandGroup>
                                        </CommandList>
                                        </Command>
                                    </PopoverContent>
                                    </Popover>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="phoneNumber"
                            render={({ field }) => (
                                <FormControl>
                                    <Input type="tel" placeholder="555-1234" {...field} value={field.value || ''} />
                                </FormControl>
                            )}
                        />
                    </div>
                     <FormMessage>{form.formState.errors.phoneNumber?.message}</FormMessage>
                </FormItem>
                 <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                           <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a currency" />
                                </SelectTrigger>
                           </FormControl>
                            <SelectContent>
                            {currencies.map(currency => (
                                <SelectItem key={currency.value} value={currency.value}>
                                {currency.label}
                                </SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>

             <FormField
                control={form.control}
                name="monthlySalary"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Monthly Salary</FormLabel>
                    <FormControl>
                        <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
            
            <FormField
              control={form.control}
              name="riskTolerance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Risk Tolerance</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select your risk tolerance" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Low">Low</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="High">High</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={isDataLoading || form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Saving..." : "Update Profile"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

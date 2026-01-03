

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
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { useFirestore, setDocumentNonBlocking, useUser } from "@/firebase"
import { doc } from "firebase/firestore"
import { updateProfile } from "firebase/auth"
import { useEffect } from "react"
import { currencies } from "@/lib/currencies"
import { phoneCodes } from "@/lib/phone-codes"
import { Skeleton } from "@/components/ui/skeleton"
import type { UserProfile } from "@/lib/types"
import { useData } from "@/context/data-context"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { Check, ChevronsUpDown, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"

const profileFormSchema = z.object({
  name: z.string().optional(),
  email: z.string().email(),
  photoURL: z.string().url("Please enter a valid URL.").or(z.literal("")).optional(),
  phoneCountryCode: z.string().optional(),
  phoneNumber: z.string().optional(),
  currency: z.string().optional(),
  monthlySalary: z.coerce.number().optional(),
  financialGoals: z.string().max(300, "Goals must be 300 characters or less.").optional(),
  riskTolerance: z.enum(["Low", "Medium", "High"]).optional(),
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
  const { firestore } = useFirestore();
  const { user } = useUser();
  const { userData, isLoading } = useData();
  const userProfile = userData.userProfile;
  const [openCombobox, setOpenCombobox] = useState(false)

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: '',
      email: '',
      photoURL: '',
      phoneCountryCode: '+1',
      phoneNumber: '',
      currency: 'USD',
      monthlySalary: 0,
      financialGoals: '',
      riskTolerance: 'Medium',
    },
    mode: "onChange",
  })

  useEffect(() => {
    if (userProfile) {
      form.reset({
        ...userProfile,
        photoURL: userProfile.photoURL || '',
        phoneCountryCode: userProfile.phoneCountryCode || '+1',
        phoneNumber: userProfile.phoneNumber || '',
      });
    }
  }, [userProfile, form]);

  async function onSubmit(data: ProfileFormValues) {
    if (!user || !firestore) {
      toast({
        title: "Update Failed",
        description: "Connection not ready. Please try again.",
        variant: "destructive",
      });
      return;
    };
    
    try {
        const userProfileRef = doc(firestore, "users", user.uid);
        
        const updateData: Partial<UserProfile> = { ...data };

        if (!updateData.phoneNumber) {
            delete updateData.phoneNumber;
            delete updateData.phoneCountryCode;
        }

        // Use a non-blocking update for Firestore
        setDocumentNonBlocking(userProfileRef, updateData, { merge: true });

        // Update Firebase Auth profile as well (non-blocking)
        if (user) {
            const authUpdateData: { displayName?: string; photoURL?: string } = {};
            if (data.name && user.displayName !== data.name) {
                authUpdateData.displayName = data.name;
            }
            if (data.photoURL && user.photoURL !== data.photoURL) {
                authUpdateData.photoURL = data.photoURL;
            }

            if (Object.keys(authUpdateData).length > 0) {
                 updateProfile(user, authUpdateData).catch(error => {
                    console.error("Error updating Firebase Auth profile:", error);
                });
            }
        }


        toast({
        title: "Profile Updated",
        description: "Your financial profile has been saved successfully.",
        })
    } catch (error) {
        console.error("Error submitting profile:", error);
        toast({
            title: "Update Failed",
            description: "There was an error updating your profile.",
            variant: "destructive",
        });
    }
  }

  const copyUidToClipboard = () => {
    if (user) {
        navigator.clipboard.writeText(user.uid);
        toast({
            title: "Copied to clipboard!",
            description: "Your User ID has been copied.",
        });
    }
  }

  if (isLoading || !userProfile || !user) {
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
            <div className="flex flex-col items-center gap-2 mt-4 sm:mt-0">
                <Badge variant={userProfile.isAdmin ? 'default' : 'secondary'}>
                    {userProfile.isAdmin ? 'Admin' : 'User'}
                </Badge>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">UID:</span>
                    <Badge variant="outline" className="flex items-center gap-2">
                        <span className="font-mono text-xs">{user.uid}</span>
                        <Copy className="h-3 w-3 cursor-pointer" onClick={copyUidToClipboard} />
                    </Badge>
                </div>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <FormField
              control={form.control}
              name="photoURL"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Profile Picture</FormLabel>
                  <div className="flex items-center gap-4">
                    <Avatar className="h-20 w-20">
                      <AvatarImage src={field.value || user.photoURL || undefined} alt={userProfile.name} />
                      <AvatarFallback>{userProfile.name?.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-grow space-y-2">
                      <FormControl>
                        <Input placeholder="https://example.com/image.png" {...field} />
                      </FormControl>
                      <FormDescription>Enter the URL of your profile picture.</FormDescription>
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                                    <Input type="tel" placeholder="555-1234" {...field} />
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
              name="financialGoals"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Financial Goals</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="e.g. Save for a house, retire early..."
                      className="resize-none"
                      {...field}
                    />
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
            <Button type="submit" disabled={isLoading || form.formState.isSubmitting || !user || !firestore || !userProfile}>
              {form.formState.isSubmitting ? 'Saving...' : 'Update Profile'}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

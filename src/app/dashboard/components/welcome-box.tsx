'use client';

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { useUser } from "@/firebase";
import { MOCK_USER } from "@/lib/data";

export function WelcomeBox() {
    const { user } = useUser();
    const displayName = user?.displayName || MOCK_USER.name;
    const welcomeIllustration = PlaceHolderImages.find(img => img.id === 'welcome-illustration');

    return (
        <Card className="bg-gradient-to-br from-primary/10 to-background overflow-hidden">
            <div className="grid md:grid-cols-2 items-center">
                <div className="p-6 md:p-8 space-y-4">
                    <h2 className="text-2xl md:text-3xl font-bold">
                        Welcome Back, {displayName ? displayName.split(' ')[0] : 'User'}!
                    </h2>
                    <p className="text-muted-foreground">
                        You're on the right track. Let's make today a financially successful day. Check in with your AI assistant for personalized advice.
                    </p>
                    <Button asChild>
                        <Link href="/dashboard/assistant">
                            Ask FinKeep AI
                            <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                    </Button>
                </div>
                <div className="hidden md:flex justify-center items-center p-6 h-full">
                    {welcomeIllustration && (
                        <Image
                            src={welcomeIllustration.imageUrl}
                            alt={welcomeIllustration.description}
                            width={300}
                            height={300}
                            className="object-contain animate-float"
                            data-ai-hint={welcomeIllustration.imageHint}
                        />
                    )}
                </div>
            </div>
        </Card>
    )
}

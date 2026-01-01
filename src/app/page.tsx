

import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, Zap, Bot } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';

export default function LandingPage() {
  const heroImage = PlaceHolderImages.find(p => p.id === 'finkeephero');

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-center p-4">
        <div className="flex items-center justify-between w-full max-w-6xl px-6 py-2 bg-card/80 backdrop-blur-sm rounded-full border border-border/50 shadow-lg">
          <div className="flex items-center gap-2">
            <Logo />
            <h1 className="text-xl font-bold tracking-tight">FinKeep</h1>
          </div>
          <nav className="hidden md:flex items-center gap-4">
            <Button variant="ghost">Features</Button>
            <Button variant="ghost">Pricing</Button>
            <Button variant="ghost">About</Button>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full">
              <Link href="/signup">Sign Up</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative w-full pt-48 pb-24 md:pt-64 md:pb-32 overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[150%] h-[150%] bg-primary/10 rounded-full blur-[100px] -z-10" />
          <div className="container px-4 md:px-6">
            <div className="flex flex-col items-center space-y-6 text-center">
              <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tighter sm:text-5xl md:text-6xl lg:text-7xl/none">
                  Take Control of Your Finances
                </h1>
                <p className="mx-auto max-w-[700px] text-muted-foreground md:text-xl">
                  FinKeep is your personal finance companion, helping you track
                  spending, create budgets, and achieve your financial goals with
                  the power of AI.
                </p>
              </div>
              <div className="space-x-4">
                <Button asChild size="lg" className="rounded-full">
                  <Link href="/signup">Get Started for Free</Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full bg-card/50">
                  <Link href="#">Learn More</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Image Section */}
        <section className="w-full pb-12 md:pb-24 lg:pb-32">
            <div className="container px-4 md:px-6">
                <div className="grid md:grid-cols-2 gap-8 items-center">
                  <Image
                      src="/img/landing/all_data.svg"
                      width={600}
                      height={400}
                      alt="All your data in one place"
                      className="rounded-2xl shadow-2xl shadow-primary/20"
                  />
                  <Image
                      src="/img/landing/savings.svg"
                      width={600}
                      height={400}
                      alt="Savings illustration"
                      className="rounded-2xl shadow-2xl shadow-primary/20"
                  />
                </div>
            </div>
        </section>

        {/* Features Section */}
        <section className="w-full py-12 md:py-24 lg:py-32 bg-secondary/50">
            <div className="container px-4 md:px-6">
                <div className="flex flex-col items-center justify-center space-y-4 text-center mb-12">
                    <div className="inline-block rounded-lg bg-muted px-3 py-1 text-sm">Key Features</div>
                    <h2 className="text-3xl font-bold tracking-tighter sm:text-5xl">Everything You Need, All in One Place</h2>
                    <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                        From smart insights to secure tracking, FinKeep provides the tools to master your money.
                    </p>
                </div>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    <div className="flex flex-col p-6 bg-card rounded-2xl shadow-sm">
                        <div className="p-3 bg-primary/10 rounded-full w-fit mb-4">
                            <Bot className="w-6 h-6 text-primary" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">AI-Powered Assistant</h3>
                        <p className="text-muted-foreground">Get personalized financial advice, budget plans, and spending summaries from FinKeepBot.</p>
                    </div>
                     <div className="flex flex-col p-6 bg-card rounded-2xl shadow-sm">
                        <div className="p-3 bg-primary/10 rounded-full w-fit mb-4">
                            <Zap className="w-6 h-6 text-primary" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">Real-Time Tracking</h3>
                        <p className="text-muted-foreground">Effortlessly track your income and expenses to see where your money is going in real-time.</p>
                    </div>
                     <div className="flex flex-col p-6 bg-card rounded-2xl shadow-sm">
                        <div className="p-3 bg-primary/10 rounded-full w-fit mb-4">
                            <ShieldCheck className="w-6 h-6 text-primary" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">Bank-Level Security</h3>
                        <p className="text-muted-foreground">Your financial data is encrypted and protected with the highest security standards.</p>
                    </div>
                </div>
            </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="flex items-center justify-center p-6 border-t">
        <p className="text-sm text-muted-foreground">&copy; 2024 FinKeep. All rights reserved.</p>
      </footer>
    </div>
  );
}

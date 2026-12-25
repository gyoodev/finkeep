'use client';

import Link from 'next/link';
import { useState, type ReactNode, type SVGProps } from 'react';
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { useAppSettings } from '@/components/app-settings-provider';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const highlights = [
  {
    icon: Wallet,
    title: 'Every account in one view',
    text: 'Cash, bills, budgets and savings goals stay connected.',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'Plan the months ahead',
    text: 'Forecast cash flow and test big decisions before making them.',
  },
  {
    icon: Sparkles,
    title: 'An assistant that knows your numbers',
    text: 'Ask questions and get answers grounded in your own data.',
  },
];

export function GoogleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width="24px"
      height="24px"
      aria-hidden="true"
      {...props}
    >
      <path
        fill="#FFC107"
        d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12s5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
      />
      <path
        fill="#FF3D00"
        d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
      />
      <path
        fill="#1976D2"
        d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.574l6.19,5.238C42.022,35.396,44,30.207,44,24C44,22.659,43.862,21.35,43.611,20.083z"
      />
    </svg>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const { settings } = useAppSettings();
  const siteName = settings.siteName || 'FinKeep';
  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,hsl(var(--accent))_0%,transparent_42%),radial-gradient(circle_at_bottom_right,hsl(var(--accent))_0%,transparent_38%)] bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:linear-gradient(to_right,hsl(var(--foreground))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--foreground))_1px,transparent_1px)] [background-size:44px_44px]"
      />
      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="grid w-full overflow-hidden rounded-[2rem] border border-primary/10 bg-card shadow-[0_32px_90px_-36px_rgba(4,46,41,0.42)] lg:min-h-[690px] lg:grid-cols-[1.08fr_0.92fr]">
          <aside className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#032f29_0%,#00694f_56%,#0a8062_100%)] p-10 text-white lg:flex lg:flex-col xl:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-lime-200/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-36 -left-24 h-80 w-80 rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-emerald-300/10 blur-2xl"
            />

            <Link href="/" className="relative inline-flex w-fit items-center gap-3">
              <span className="rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15">
                <Logo className="h-9 w-9" />
              </span>
              <span className="text-xl font-extrabold tracking-tight">{siteName}</span>
            </Link>

            <div className="relative mt-14 space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-lime-100 ring-1 ring-white/10">
                <Sparkles size={13} /> Your money, in focus
              </span>
              <h2 className="max-w-md text-4xl font-extrabold leading-[1.08] tracking-[-0.045em] xl:text-[2.75rem]">
                A calmer way to manage your money.
              </h2>
              <p className="max-w-sm text-sm leading-relaxed text-emerald-50/80">
                Track every account, plan the months ahead and make confident decisions — all in one
                private workspace.
              </p>
            </div>

            <div className="relative mt-10 space-y-3">
              {highlights.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime-200 text-emerald-950">
                    <Icon size={17} />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-white">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-emerald-50/70">{text}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="relative mt-auto flex items-center gap-2 pt-10 text-xs text-emerald-50/70">
              <ShieldCheck size={15} className="text-lime-200" />
              Your data stays private and secure.
            </p>
          </aside>

          <main className="relative flex flex-col justify-center bg-card px-6 py-8 sm:px-10 sm:py-10 lg:px-14">
            <div className="mb-8 flex items-center justify-between">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight lg:hidden"
              >
                <Logo className="h-8 w-8" />
                {siteName}
              </Link>
              <Link
                href="/"
                className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft size={14} />
                Back to home
              </Link>
            </div>
            <div className="mx-auto w-full max-w-md">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}

export function AuthAlert({
  variant,
  children,
}: {
  variant: 'error' | 'success';
  children: ReactNode;
}) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-relaxed',
        variant === 'error'
          ? 'border-destructive/25 bg-destructive/5 text-destructive'
          : 'border-primary/20 bg-accent/70 text-accent-foreground',
      )}
    >
      {children}
    </div>
  );
}

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  minLength,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 rounded-xl border-input bg-background pr-11 text-sm"
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

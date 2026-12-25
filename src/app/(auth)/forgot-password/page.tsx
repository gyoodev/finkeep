'use client';

import Link from 'next/link';
import { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/firebase';
import { AuthAlert, AuthShell } from '../auth-shell';

const ForgotSchema = z.object({
  email: z.string().trim().email({ message: 'Please enter a valid email address.' }),
});

export default function ForgotPasswordPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const sendReset = async () => {
    if (busy) return;
    setError(null);

    const validation = ForgotSchema.safeParse({ email });
    if (!validation.success) {
      setError(validation.error.errors[0].message);
      return;
    }

    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (cause: unknown) {
      const code =
        typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      if (code === 'auth/user-not-found') {
        setSent(true);
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many reset requests. Wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setError('Network error. Check your connection and try again.');
      } else {
        setError('We couldn’t send the reset email right now. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-7">
        {sent ? (
          <>
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-foreground">
                <ShieldCheck size={13} /> Reset link sent
              </span>
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
                <Mail size={22} />
              </div>
              <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">
                Check your inbox
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                If an account exists for{' '}
                <span className="font-semibold text-foreground">{email.trim()}</span>, we sent a
                secure link to reset your password.
              </p>
            </div>

            <AuthAlert variant="success">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
              <span>
                The link may take a minute to arrive. Check your spam folder if you don&apos;t see
                it. It will expire for your security.
              </span>
            </AuthAlert>

            <div className="grid gap-3">
              <Button asChild className="h-11 w-full rounded-xl text-sm font-bold">
                <Link href="/login">
                  Back to sign in <ArrowRight size={16} />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void sendReset()}
                className="h-11 w-full rounded-xl text-sm font-semibold"
              >
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" /> Sending again…
                  </>
                ) : (
                  'Resend email'
                )}
              </Button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSent(false);
                setError(null);
              }}
              className="mx-auto block text-sm font-semibold text-primary hover:underline"
            >
              Use a different email
            </button>
          </>
        ) : (
          <>
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-foreground">
                <ShieldCheck size={13} /> Account recovery
              </span>
              <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">
                Forgot your password?
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Enter the email linked to your FinKeep account and we&apos;ll send you a secure link
                to choose a new password.
              </p>
            </div>

            {error && (
              <AuthAlert variant="error">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </AuthAlert>
            )}

            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                void sendReset();
              }}
            >
              <div className="grid gap-2">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="h-11 rounded-xl border-input bg-background pl-10 text-sm"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-xl text-sm font-bold shadow-sm shadow-primary/20"
              >
                {busy ? (
                  <>
                    <Loader2 className="animate-spin" /> Sending reset link…
                  </>
                ) : (
                  <>
                    Send reset link <ArrowRight size={16} />
                  </>
                )}
              </Button>
            </form>

            <Link
              href="/login"
              className="mx-auto flex w-fit items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowLeft size={15} /> Back to sign in
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
}

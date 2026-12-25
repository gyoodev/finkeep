'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { AuthAlert, AuthShell, GoogleIcon, PasswordInput } from '../auth-shell';

const LoginSchema = z.object({
  email: z.string().trim().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(1, { message: 'Password is required.' }),
});

export default function LoginPage() {
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  const [native, setNative] = useState(false);

  useEffect(() => setNative(Capacitor.isNativePlatform()), []);

  const handleGoogleSignIn = async () => {
    if (busy) return;
    const provider = new GoogleAuthProvider();
    setError(null);
    if (native) {
      setError('Google sign-in is available on the website. Use email and password in the app.');
      return;
    }
    setBusy('google');
    try {
      const { user } = await signInWithPopup(auth, provider);
      const ref = doc(firestore, 'users', user.uid);
      if (!(await getDoc(ref)).exists()) {
        await setDoc(ref, {
          id: user.uid,
          name: user.displayName || 'New User',
          email: user.email,
          currency: 'USD',
          monthlySalary: 0,
          riskTolerance: 'Medium',
          role: 'user',
        });
      }
      router.replace('/dashboard');
    } catch (cause: unknown) {
      const code =
        typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in was cancelled.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the Google sign-in window. Allow pop-ups and try again.');
      } else if (code === 'auth/account-exists-with-different-credential') {
        setError('An account already exists with this email. Sign in with your password instead.');
      } else {
        setError('Google sign-in failed. Please try again or use your email and password.');
      }
      setBusy(null);
    }
  };

  const handleEmailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const validation = LoginSchema.safeParse({ email, password });
    if (!validation.success) {
      setError(validation.error.errors[0].message);
      return;
    }

    setBusy('email');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/dashboard');
    } catch (cause: unknown) {
      const code =
        typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      let message = 'Failed to log in. Please try again.';
      switch (code) {
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          message = 'Invalid email or password. Please try again.';
          break;
        case 'auth/invalid-email':
          message = 'Please enter a valid email address.';
          break;
        case 'auth/too-many-requests':
          message = 'Too many attempts. Wait a moment and try again, or reset your password.';
          break;
        case 'auth/user-disabled':
          message = 'This account has been disabled. Contact support for help.';
          break;
        case 'auth/network-request-failed':
          message = 'Network error. Check your connection and try again.';
          break;
      }
      setError(message);
      setBusy(null);
    }
  };

  return (
    <AuthShell>
      <div className="space-y-7">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-accent-foreground">
            <ShieldCheck size={13} /> Secure sign in
          </span>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">
            Welcome back
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Sign in to continue to your FinKeep workspace.
          </p>
        </div>

        {error && (
          <AuthAlert variant="error">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </AuthAlert>
        )}

        <form className="space-y-5" onSubmit={handleEmailLogin}>
          <div className="grid gap-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-11 rounded-xl border-input bg-background text-sm"
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={busy !== null}
            className="h-11 w-full rounded-xl text-sm font-bold shadow-sm shadow-primary/20"
          >
            {busy === 'email' ? (
              <>
                <Loader2 className="animate-spin" /> Signing in…
              </>
            ) : (
              <>
                Sign in <ArrowRight size={16} />
              </>
            )}
          </Button>
        </form>

        {!native && (
          <>
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              Or continue with
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={busy !== null}
              onClick={handleGoogleSignIn}
              className="h-11 w-full rounded-xl text-sm font-semibold"
            >
              {busy === 'google' ? (
                <>
                  <Loader2 className="animate-spin" /> Connecting to Google…
                </>
              ) : (
                <>
                  <GoogleIcon className="h-4 w-4" /> Sign in with Google
                </>
              )}
            </Button>
          </>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="font-semibold text-primary hover:underline">
            Create one free
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore, setDocumentNonBlocking } from '@/firebase';
import { AuthAlert, AuthShell, GoogleIcon, PasswordInput } from '../auth-shell';

const SignupSchema = z.object({
  fullName: z.string().trim().min(2, { message: 'Full name must be at least 2 characters.' }),
  email: z.string().trim().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters long.' }),
});

export default function SignupPage() {
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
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
      setError('Google sign-up is available on the website. Use email and password in the app.');
      return;
    }
    setBusy('google');
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      const userProfileRef = doc(firestore, 'users', user.uid);
      if (!(await getDoc(userProfileRef)).exists()) {
        setDocumentNonBlocking(
          userProfileRef,
          {
            id: user.uid,
            name: user.displayName || 'New User',
            email: user.email,
            currency: 'USD',
            monthlySalary: 0,
            riskTolerance: 'Medium',
            role: 'user',
          },
          { merge: true },
        );
      }
      router.replace('/dashboard');
    } catch (cause: unknown) {
      const code =
        typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-up was cancelled.');
      } else if (code === 'auth/popup-blocked') {
        setError('Your browser blocked the Google sign-up window. Allow pop-ups and try again.');
      } else if (code === 'auth/account-exists-with-different-credential') {
        setError('An account already exists with this email. Sign in with your password instead.');
      } else {
        setError('Google sign-up failed. Please try again or create an account with email.');
      }
      setBusy(null);
    }
  };

  const handleEmailSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);

    const validation = SignupSchema.safeParse({ fullName, email, password });
    if (!validation.success) {
      setError(validation.error.errors[0].message);
      return;
    }

    setBusy('email');
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const user = userCredential.user;
      const userProfileRef = doc(firestore, 'users', user.uid);
      setDocumentNonBlocking(
        userProfileRef,
        {
          id: user.uid,
          name: fullName.trim(),
          email: email.trim(),
          currency: 'USD',
          monthlySalary: 0,
          riskTolerance: 'Medium',
          role: 'user',
        },
        { merge: true },
      );
      router.replace('/dashboard');
    } catch (cause: unknown) {
      const code =
        typeof cause === 'object' && cause && 'code' in cause ? String(cause.code) : '';
      let message = 'Failed to create an account. Please try again.';
      switch (code) {
        case 'auth/email-already-in-use':
          message = 'This email is already in use. Try signing in instead.';
          break;
        case 'auth/weak-password':
          message = 'The password is too weak. Use at least 6 characters.';
          break;
        case 'auth/invalid-email':
          message = 'Please enter a valid email address.';
          break;
        case 'auth/too-many-requests':
          message = 'Too many attempts. Wait a moment and try again.';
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
            <Sparkles size={13} /> Start for free
          </span>
          <h1 className="text-3xl font-extrabold tracking-[-0.04em] text-foreground sm:text-4xl">
            Create your account
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Set up your FinKeep workspace in less than a minute.
          </p>
        </div>

        {error && (
          <AuthAlert variant="error">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </AuthAlert>
        )}

        <form className="space-y-5" onSubmit={handleEmailSignUp}>
          <div className="grid gap-2">
            <Label htmlFor="full-name">Full name</Label>
            <Input
              id="full-name"
              placeholder="Sofia Davis"
              autoComplete="name"
              required
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="h-11 rounded-xl border-input bg-background text-sm"
            />
          </div>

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
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              value={password}
              onChange={setPassword}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              required
              minLength={6}
            />
            <p className="text-xs text-muted-foreground">Use at least 6 characters.</p>
          </div>

          <Button
            type="submit"
            disabled={busy !== null}
            className="h-11 w-full rounded-xl text-sm font-bold shadow-sm shadow-primary/20"
          >
            {busy === 'email' ? (
              <>
                <Loader2 className="animate-spin" /> Creating account…
              </>
            ) : (
              <>
                Create free account <ArrowRight size={16} />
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
                  <GoogleIcon className="h-4 w-4" /> Sign up with Google
                </>
              )}
            </Button>
          </>
        )}

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          By creating an account you agree to our{' '}
          <Link href="/terms" className="font-semibold text-primary hover:underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="font-semibold text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

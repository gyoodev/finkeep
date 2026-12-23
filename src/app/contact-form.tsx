'use client';
import { useState, useRef } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { useFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const contactSchema = z.object({
  name: z.string().trim().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().trim().email({ message: "Please enter a valid email." }),
  message: z.string().trim().min(10, { message: "Message must be at least 10 characters." }).max(10000),
});

type FormData = z.infer<typeof contactSchema>;

type FormState = {
  message: string | null;
  errors: Record<string, string[]> | null;
  isSuccess: boolean;
};

export function ContactForm() {
  const { firestore } = useFirebase();
  const [state, setState] = useState<FormState>({ message: null, errors: null, isSuccess: false });
  const [isPending, setIsPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsPending(true);
    setState({ message: null, errors: null, isSuccess: false });

    if (!firestore) {
        setState({ message: "Database connection not available. Please try again later.", errors: null, isSuccess: false });
        setIsPending(false);
        return;
    }

    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get('name'),
      email: formData.get('email'),
      message: formData.get('message'),
    };

    const validatedFields = contactSchema.safeParse(data);

    if (!validatedFields.success) {
      setState({
        errors: validatedFields.error.flatten().fieldErrors,
        message: "Please correct the errors below.",
        isSuccess: false,
      });
      setIsPending(false);
      return;
    }

    try {
      const contactMessagesRef = collection(firestore, "contactMessages");
      await addDoc(contactMessagesRef, {
        ...validatedFields.data,
        createdAt: serverTimestamp(),
      });

      setState({
        errors: null,
        message: "Thank you for your message! We'll get back to you soon.",
        isSuccess: true,
      });
      formRef.current?.reset();
    } catch (error) {
      console.error("Error storing contact message:", error);
      setState({
        errors: null,
        message: "Something went wrong. Please try again later.",
        isSuccess: false,
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Card className="bg-card/60 backdrop-blur-lg border-white/20">
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} ref={formRef} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" placeholder="Your Name" />
              {state?.errors?.name && (
                <p className="text-sm text-destructive">{state.errors.name[0]}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" placeholder="you@example.com" />
              {state?.errors?.email && (
                <p className="text-sm text-destructive">{state.errors.email[0]}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea id="message" name="message" placeholder="Your message..." rows={5} />
            {state?.errors?.message && (
              <p className="text-sm text-destructive">{state.errors.message[0]}</p>
            )}
          </div>
          <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? (
                <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
                </>
            ) : (
                'Send Message'
            )}
            </Button>
        </form>
        {state.message && (
          <Alert variant={state.isSuccess ? "default" : "destructive"} className="mt-4">
            {state.isSuccess ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

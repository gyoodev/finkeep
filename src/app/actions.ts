'use server';

import { z } from 'zod';
import { initializeFirebase } from './firebase-admin';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const contactSchema = z.object({
  name: z.string().trim().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().trim().email({ message: "Please enter a valid email." }),
  message: z.string().trim().min(10, { message: "Message must be at least 10 characters." }),
});

export async function handleContactForm(prevState: any, formData: FormData) {
  const validatedFields = contactSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    message: formData.get('message'),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: null,
      isSuccess: false,
    };
  }

  try {
    const { db } = initializeFirebase();
    const contactMessagesRef = collection(db, "contactMessages");
    
    await addDoc(contactMessagesRef, {
      ...validatedFields.data,
      createdAt: serverTimestamp(),
    });

    return {
      errors: {},
      message: "Thank you for your message! We'll get back to you soon.",
      isSuccess: true,
    };
  } catch (error) {
    console.error("Error storing contact message:", error);
    return {
      errors: {},
      message: "Something went wrong. Please try again later.",
      isSuccess: false,
    };
  }
}

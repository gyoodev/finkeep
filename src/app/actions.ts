'use server';

import { z } from 'zod';
import { initializeFirebase } from './firebase-admin';
import { collection, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { getAuth } from 'firebase-admin/auth';

const contactSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  email: z.string().email({ message: "Please enter a valid email." }),
  message: z.string().min(10, { message: "Message must be at least 10 characters." }),
});

const profileFormSchema = z.object({
  name: z.string().optional(),
  phoneCountryCode: z.string().optional(),
  phoneNumber: z.string().optional(),
  currency: z.string().optional(),
  monthlySalary: z.coerce.number().optional(),
  riskTolerance: z.enum(["Low", "Medium", "High"]).optional(),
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

export async function updateUserProfile(userId: string, data: unknown) {
    const validatedFields = profileFormSchema.safeParse(data);

    if (!validatedFields.success) {
        // This should not happen if client-side validation is working
        throw new Error("Invalid data provided to server action.");
    }
    
    if (!userId) {
        throw new Error("User not authenticated.");
    }

    try {
        const { db, app } = initializeFirebase();
        const userProfileRef = doc(db, 'users', userId);
        
        await updateDoc(userProfileRef, validatedFields.data);

        // Also update the display name in Firebase Auth
        await getAuth(app).updateUser(userId, {
          displayName: validatedFields.data.name
        });

        return { success: true, message: "Profile updated successfully." };
    } catch (error) {
        console.error('Error updating profile in server action:', error);
        return { success: false, message: "A server error occurred while updating the profile." };
    }
}

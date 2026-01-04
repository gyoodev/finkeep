
'use server';

import { z } from 'zod';
import { initializeFirebase } from './firebase-admin';
import { collection, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';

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
        return { success: false, message: "Invalid data provided to server action." };
    }
    
    if (!userId) {
        return { success: false, message: "User not authenticated." };
    }

    try {
        const { db } = initializeFirebase();
        const userProfileRef = doc(db, 'users', userId);
        
        const updateData: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(validatedFields.data)) {
            // Only include fields that have a meaningful, non-empty value.
            // This prevents writing empty strings or undefined to Firestore.
            if (value !== undefined && value !== '') {
                updateData[key] = value;
            }
        }
        
        // Only perform the update if there's actually data to update.
        if (Object.keys(updateData).length > 0) {
            await updateDoc(userProfileRef, updateData);
        }

        return { success: true, message: "Profile updated successfully." };
    } catch (error) {
        console.error('Error updating profile in server action:', error);
        return { success: false, message: "A server error occurred while updating the profile." };
    }
}

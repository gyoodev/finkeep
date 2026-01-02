'use client';

import { useState, useEffect } from 'react';
import { useFirestore, useUser } from '@/firebase';
import { doc, getDoc, getDocs, collection, query } from 'firebase/firestore';
import type { UserProfile, Transaction, Budget } from '@/lib/types';
import { getCategoryIcon } from '@/lib/data';

export interface UserData {
  userProfile: UserProfile | null;
  transactions: Transaction[];
  budgets: Budget[];
}

interface UseUserDataResult {
  data: UserData;
  isLoading: boolean;
  error: Error | null;
}

export function useUserData(): UseUserDataResult {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  
  const [data, setData] = useState<UserData>({
    userProfile: null,
    transactions: [],
    budgets: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // We need to wait for Firebase to initialize, and the user to be authenticated.
    if (isUserLoading || !user || !firestore) {
      // If we are still loading, or don't have a user or firestore instance, we can't fetch data.
      // We set loading to true to show the loading state, but don't try to fetch.
      setIsLoading(true);
      return;
    }

    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Fetch User Profile
        const userProfileRef = doc(firestore, 'users', user.uid);
        const userProfileSnap = await getDoc(userProfileRef);
        const userProfile = userProfileSnap.exists() ? { id: userProfileSnap.id, ...userProfileSnap.data() } as UserProfile : null;

        // Fetch Transactions
        const transactionsQuery = query(collection(firestore, 'users', user.uid, 'transactions'));
        const transactionsSnap = await getDocs(transactionsQuery);
        const transactions = transactionsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
        
        // Fetch Budgets
        const budgetsQuery = query(collection(firestore, 'users', user.uid, 'budgets'));
        const budgetsSnap = await getDocs(budgetsQuery);
        const budgets = budgetsSnap.docs.map(doc => ({ id: doc.id, ...doc.data(), icon: getCategoryIcon(doc.data().category) } as Budget));

        setData({ userProfile, transactions, budgets });
      } catch (e: any) {
        console.error("Failed to fetch user data:", e);
        setError(e);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [user, isUserLoading, firestore]);

  return { data, isLoading, error };
}

'use client';

import { useState, useEffect } from 'react';
import { useFirestore, useUser } from '@/firebase';
import { doc, collection, query, onSnapshot, Unsubscribe } from 'firebase/firestore';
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
    if (isUserLoading || !user || !firestore) {
      setIsLoading(true);
      return;
    }

    setIsLoading(true);
    setError(null);

    const unsubscribes: Unsubscribe[] = [];

    try {
      // User Profile Listener
      const userProfileRef = doc(firestore, 'users', user.uid);
      const profileUnsubscribe = onSnapshot(userProfileRef, (docSnap) => {
        const userProfile = docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as UserProfile : null;
        setData(prevData => ({ ...prevData, userProfile }));
      }, (e) => {
        console.error("Failed to fetch user profile:", e);
        setError(e);
      });
      unsubscribes.push(profileUnsubscribe);

      // Transactions Listener
      const transactionsQuery = query(collection(firestore, 'users', user.uid, 'transactions'));
      const transactionsUnsubscribe = onSnapshot(transactionsQuery, (querySnap) => {
        const transactions = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
        setData(prevData => ({ ...prevData, transactions }));
      }, (e) => {
        console.error("Failed to fetch transactions:", e);
        setError(e);
      });
      unsubscribes.push(transactionsUnsubscribe);

      // Budgets Listener
      const budgetsQuery = query(collection(firestore, 'users', user.uid, 'budgets'));
      const budgetsUnsubscribe = onSnapshot(budgetsQuery, (querySnap) => {
        const budgets = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data(), icon: getCategoryIcon(doc.data().category) } as Budget));
        setData(prevData => ({ ...prevData, budgets }));
      }, (e) => {
        console.error("Failed to fetch budgets:", e);
        setError(e);
      });
      unsubscribes.push(budgetsUnsubscribe);

    } catch (e: any) {
        console.error("Error setting up listeners:", e);
        setError(e);
    } finally {
        setIsLoading(false);
    }
    
    // Cleanup listeners on component unmount
    return () => {
      unsubscribes.forEach(unsub => unsub());
    };

  }, [user, isUserLoading, firestore]);

  return { data, isLoading, error };
}

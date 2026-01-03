
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useFirestore, useUser } from '@/firebase';
import { doc, collection, query, onSnapshot, Unsubscribe, where, getDocs, writeBatch, Query } from 'firebase/firestore';
import type { UserProfile, Transaction, Budget, Investment } from '@/lib/types';
import { getCategoryIcon } from '@/lib/data';

export interface UserData {
  userProfile: UserProfile | null;
  transactions: Transaction[];
  budgets: Budget[];
  investments: Investment[];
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
    investments: [],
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
      const userProfileRef = doc(firestore, 'users', user.uid);
      const profileUnsubscribe = onSnapshot(userProfileRef, (docSnap) => {
        const userProfile = docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as UserProfile : null;
        setData(prevData => ({ ...prevData, userProfile }));
        // Only set loading to false after the primary user profile data is fetched.
        setIsLoading(false);
      }, (e) => {
        console.error("Failed to fetch user profile:", e);
        setError(e);
        setIsLoading(false);
      });
      unsubscribes.push(profileUnsubscribe);

      const transactionsQuery = query(collection(firestore, 'users', user.uid, 'transactions'));
      const transactionsUnsubscribe = onSnapshot(transactionsQuery, (querySnap) => {
        const transactionData = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
        setData(prevData => ({ ...prevData, transactions: transactionData }));
      }, (e) => {
        console.error("Failed to fetch transactions:", e);
        setError(e);
      });
      unsubscribes.push(transactionsUnsubscribe);

      const budgetsQuery = query(collection(firestore, 'users', user.uid, 'budgets'));
      const budgetsUnsubscribe = onSnapshot(budgetsQuery, (querySnap) => {
        const budgetData = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data(), icon: getCategoryIcon(doc.data().category) } as Budget));
        setData(prevData => ({ ...prevData, budgets: budgetData }));
      }, (e) => {
        console.error("Failed to fetch budgets:", e);
        setError(e);
      });
      unsubscribes.push(budgetsUnsubscribe);

      const investmentsQuery = query(collection(firestore, 'users', user.uid, 'investments'));
      const investmentsUnsubscribe = onSnapshot(investmentsQuery, (querySnap) => {
        const investmentData = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Investment));
        setData(prevData => ({ ...prevData, investments: investmentData }));
      }, (e) => {
          console.error("Failed to fetch investments:", e);
          setError(e);
      });
      unsubscribes.push(investmentsUnsubscribe);


    } catch (e: any) {
        console.error("Error setting up listeners:", e);
        setError(e);
        setIsLoading(false);
    }
    
    return () => {
      unsubscribes.forEach(unsub => unsub());
    };

  }, [user, isUserLoading, firestore]);

  return { data, isLoading, error };
}


'use client';

import { useState, useEffect, useCallback } from 'react';
import { useFirestore, useUser } from '@/firebase';
import { doc, collection, query, onSnapshot, Unsubscribe, where, getDocs, writeBatch, Query } from 'firebase/firestore';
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

  const calculateBudgetTotals = useCallback(async (transactions: Transaction[], budgets: Budget[]) => {
    if (!user || !firestore || budgets.length === 0) return;

    const batch = writeBatch(firestore);
    let hasChanges = false;

    const monthlyTransactions = transactions.filter(t => {
        const transactionDate = new Date(t.date);
        const now = new Date();
        return transactionDate.getFullYear() === now.getFullYear() && transactionDate.getMonth() === now.getMonth();
    });

    for (const budget of budgets) {
        const spent = monthlyTransactions
            .filter(t => t.category === budget.category && t.type === 'Expense')
            .reduce((acc, t) => acc + t.amount, 0);

        if (budget.spent !== spent) {
            const budgetRef = doc(firestore, "users", user.uid, "budgets", budget.id);
            batch.update(budgetRef, { spent });
            hasChanges = true;
        }
    }

    if (hasChanges) {
        try {
            await batch.commit();
        } catch (e) {
            console.error("Failed to update budget totals:", e);
        }
    }
  }, [user, firestore]);

  useEffect(() => {
    if (isUserLoading || !user || !firestore) {
      setIsLoading(true);
      return;
    }

    setIsLoading(true);
    setError(null);

    const unsubscribes: Unsubscribe[] = [];
    let transactionData: Transaction[] = [];
    let budgetData: Budget[] = [];

    try {
      const userProfileRef = doc(firestore, 'users', user.uid);
      const profileUnsubscribe = onSnapshot(userProfileRef, (docSnap) => {
        const userProfile = docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as UserProfile : null;
        setData(prevData => ({ ...prevData, userProfile }));
      }, (e) => {
        console.error("Failed to fetch user profile:", e);
        setError(e);
      });
      unsubscribes.push(profileUnsubscribe);

      const transactionsQuery = query(collection(firestore, 'users', user.uid, 'transactions'));
      const transactionsUnsubscribe = onSnapshot(transactionsQuery, (querySnap) => {
        transactionData = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
        setData(prevData => ({ ...prevData, transactions: transactionData }));
        calculateBudgetTotals(transactionData, budgetData);
      }, (e) => {
        console.error("Failed to fetch transactions:", e);
        setError(e);
      });
      unsubscribes.push(transactionsUnsubscribe);

      const budgetsQuery = query(collection(firestore, 'users', user.uid, 'budgets'));
      const budgetsUnsubscribe = onSnapshot(budgetsQuery, (querySnap) => {
        budgetData = querySnap.docs.map(doc => ({ id: doc.id, ...doc.data(), icon: getCategoryIcon(doc.data().category) } as Budget));
        setData(prevData => ({ ...prevData, budgets: budgetData }));
        calculateBudgetTotals(transactionData, budgetData);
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
    
    return () => {
      unsubscribes.forEach(unsub => unsub());
    };

  }, [user, isUserLoading, firestore, calculateBudgetTotals]);

  return { data, isLoading, error };
}

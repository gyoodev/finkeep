'use client';
import { useLiveDoc, useFirestore, useUser, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { useMemo } from "react";
import { useData } from "@/context/data-context";

export function useAdmin() {
    const { user, isUserLoading } = useUser();
    const { userData, isLoading: isDataLoading } = useData();

    const { isAdmin, isLoading } = useMemo(() => {
        if (isUserLoading || isDataLoading) {
            return { isAdmin: false, isLoading: true };
        }
        
        if (!user || !userData.userProfile) {
            return { isAdmin: false, isLoading: false };
        }
        
        return { isAdmin: userData.userProfile.role === 'admin', isLoading: false };
    }, [isUserLoading, isDataLoading, user, userData.userProfile]);

    return { isAdmin, isLoading };
}

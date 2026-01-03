'use client';
import { useLiveDoc, useFirestore, useUser, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { useMemo } from "react";

export function useAdmin() {
    const { user, isUserLoading } = useUser();
    const { firestore } = useFirestore();

    const userProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, 'users', user.uid);
    }, [firestore, user]);

    const { data: userProfile, isLoading: isProfileLoading } = useLiveDoc<UserProfile>(userProfileRef);

    const { isAdmin, isLoading } = useMemo(() => {
        const profileLoaded = !isUserLoading && !isProfileLoading;
        if (!profileLoaded) {
            return { isAdmin: false, isLoading: true };
        }
        return { isAdmin: userProfile?.isAdmin === true, isLoading: false };
    }, [isUserLoading, isProfileLoading, userProfile]);

    return { isAdmin, isLoading };
}

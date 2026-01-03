'use client';
import { useLiveDoc, useFirestore, useUser, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";

export function useAdmin() {
    const { user, isUserLoading } = useUser();
    const { firestore } = useFirestore();

    const userProfileRef = useMemoFirebase(() => {
        if (!user || !firestore) return null;
        return doc(firestore, `users`, user.uid);
    }, [firestore, user]);

    const { data: userProfile, isLoading: isProfileLoading } = useLiveDoc<UserProfile>(userProfileRef);

    const isAdmin = userProfile?.isAdmin === true;
    const isLoading = isUserLoading || isProfileLoading;

    return { isAdmin, isLoading };
}

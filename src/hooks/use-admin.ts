
'use client';
import { useDoc, useFirestore, useUser } from "@/firebase";
import { doc } from "firebase/firestore";
import type { UserProfile } from "@/lib/types";
import { useMemo } from "react";

export function useAdmin() {
    const { user } = useUser();
    const { firestore } = useFirestore();

    const userProfileRef = useMemo(() => {
        if (!user) return null;
        return doc(firestore, `users/${user.uid}/userProfiles/${user.uid}`);
    }, [firestore, user]);

    const { data: userProfile, isLoading } = useDoc<UserProfile>(userProfileRef);

    const isAdmin = userProfile?.isAdmin === true;

    return { isAdmin, isLoading };
}

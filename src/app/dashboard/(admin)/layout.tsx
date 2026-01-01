
'use client';

import { useAdmin } from "@/hooks/use-admin";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { isAdmin, isLoading } = useAdmin();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && !isAdmin) {
            router.push('/dashboard');
        }
    }, [isAdmin, isLoading, router]);

    if (isLoading) {
        return <div>Loading...</div>;
    }

    if (!isAdmin) {
        return null;
    }

    return <>{children}</>;
}

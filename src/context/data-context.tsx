'use client';

import React, { createContext, useContext, ReactNode } from 'react';
import { useUserData, UserData } from '@/hooks/use-user-data';
import { Skeleton } from '@/components/ui/skeleton';

interface DataContextValue {
  userData: UserData;
  isLoading: boolean;
  error: Error | null;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, error } = useUserData();

  const LoadingComponent = (
    <div className="p-6 space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
        </div>
         <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
            <Skeleton className="lg:col-span-4 h-80" />
            <Skeleton className="lg:col-span-3 h-80" />
        </div>
        <Skeleton className="h-96" />
    </div>
  );

  const ErrorComponent = (
    <div className="flex items-center justify-center h-screen">
        <div className="text-center">
            <h2 className="text-xl font-semibold text-destructive">Failed to load data</h2>
            <p className="text-muted-foreground">{error?.message}</p>
        </div>
    </div>
  );

  // While data is loading for the first time, show loading skeleton inside the main content area.
  // The layout itself (sidebar, header) should still render.
  // Let child components decide if they need to show their own loading state
  // if data is being refetched.
  return (
    <DataContext.Provider value={{ userData: data, isLoading, error }}>
      {isLoading && !data.userProfile ? (
        // Pass a loading state as children if we are loading and have no data at all
        <main className="flex-1 p-4 sm:p-6">
            {LoadingComponent}
        </main>
      ) : error ? (
        // Pass an error state if something went wrong
         <main className="flex-1 p-4 sm:p-6">
            {ErrorComponent}
        </main>
      ) : (
        children
      )}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}

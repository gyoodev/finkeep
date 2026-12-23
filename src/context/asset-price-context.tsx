'use client';

import React, { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, onSnapshot, Unsubscribe } from 'firebase/firestore';
import type { Asset } from '@/lib/types';

type Prices = Record<string, number>;

interface AssetPriceContextValue {
  assets: Asset[];
  prices: Prices;
  isLoading: boolean;
  error: Error | null;
}

const AssetPriceContext = createContext<AssetPriceContextValue | undefined>(undefined);


export function AssetPriceProvider({ children }: { children: ReactNode }) {
  const firestore = useFirestore();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [prices, setPrices] = useState<Prices>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);


  // Listen for initial asset data
  useEffect(() => {
    if (!firestore) return;

    setIsLoading(true);
    const assetsQuery = query(collection(firestore, 'assets'));
    const unsubscribe = onSnapshot(assetsQuery, 
      (snapshot) => {
        const assetData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Asset));
        
        // Remove duplicates
        const uniqueAssets = Array.from(new Map(assetData.map(asset => [asset.symbol, asset])).values());

        setAssets(uniqueAssets);
        
        const initialPrices = uniqueAssets.reduce((acc, asset) => {
          acc[asset.symbol] = asset.price;
          return acc;
        }, {} as Prices);
        setPrices(initialPrices);

        setIsLoading(false);
      }, 
      (err) => {
        console.error("Failed to fetch assets:", err);
        setError(err);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [firestore]);


  const value = { assets, prices, isLoading, error };

  return (
    <AssetPriceContext.Provider value={value}>
      {children}
    </AssetPriceContext.Provider>
  );
}

export function useAssetPrices() {
  const context = useContext(AssetPriceContext);
  if (context === undefined) {
    throw new Error('useAssetPrices must be used within an AssetPriceProvider');
  }
  return context;
}

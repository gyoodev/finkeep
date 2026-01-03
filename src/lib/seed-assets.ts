
import { Firestore, collection, writeBatch, getDocs, query, doc } from "firebase/firestore";
import type { Asset } from "./types";

const initialAssets: Omit<Asset, 'id'>[] = [
    // Stocks
    { symbol: 'AAPL', name: 'Apple Inc.', type: 'stock', price: 172.28 },
    { symbol: 'MSFT', name: 'Microsoft Corp.', type: 'stock', price: 340.54 },
    { symbol: 'GOOGL', name: 'Alphabet Inc.', type: 'stock', price: 138.57 },
    { symbol: 'AMZN', name: 'Amazon.com, Inc.', type: 'stock', price: 134.68 },
    { symbol: 'TSLA', name: 'Tesla, Inc.', type: 'stock', price: 256.49 },

    // Crypto
    { symbol: 'BTC', name: 'Bitcoin', type: 'crypto', price: 34435.40 },
    { symbol: 'ETH', name: 'Ethereum', type: 'crypto', price: 1817.02 },
    { symbol: 'SOL', name: 'Solana', type: 'crypto', price: 39.58 },
    { symbol: 'XRP', name: 'XRP', type: 'crypto', price: 0.71 },
    { symbol: 'DOGE', name: 'Dogecoin', type: 'crypto', price: 0.078 },

    // Metals
    { symbol: 'XAU', name: 'Gold', type: 'metal', price: 1985.50 }, // per ounce
    { symbol: 'XAG', name: 'Silver', type: 'metal', price: 22.85 }, // per ounce
    { symbol: 'XPT', name: 'Platinum', type: 'metal', price: 925.00 }, // per ounce
];

export async function seedAssets(db: Firestore) {
    const assetsRef = collection(db, "assets");
    
    // Check if the collection is already seeded
    const q = query(assetsRef);
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
        // console.log("Assets collection already seeded.");
        return;
    }

    console.log("Seeding assets collection...");
    const batch = writeBatch(db);

    initialAssets.forEach(asset => {
        const docRef = doc(collection(db, "assets"));
        batch.set(docRef, asset);
    });

    try {
        await batch.commit();
        console.log("Assets collection has been seeded successfully.");
    } catch (error) {
        console.error("Error seeding assets collection: ", error);
    }
}

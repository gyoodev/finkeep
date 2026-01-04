'use server';

import { Firestore, collection, doc, writeBatch, getDoc } from "firebase/firestore";

const legalContentIds = ['faq', 'terms', 'privacy'];

const initialContent = {
    title: "",
    content: ""
};

export async function seedLegalContent(db: Firestore) {
    const legalContentRef = collection(db, "legalContent");
    const batch = writeBatch(db);
    let shouldCommit = false;

    console.log("Checking for legal content seeding...");

    for (const id of legalContentIds) {
        const docRef = doc(legalContentRef, id);
        try {
            const docSnap = await getDoc(docRef);
            if (!docSnap.exists()) {
                const title = id.charAt(0).toUpperCase() + id.slice(1).replace(/([A-Z])/g, ' $1');
                console.log(`Document ${id} does not exist. Adding to batch.`);
                batch.set(docRef, { 
                    title: title, 
                    content: `Content for ${title} page goes here.` 
                });
                shouldCommit = true;
            }
        } catch (error) {
            console.error(`Error checking document ${id}:`, error);
        }
    }

    if (shouldCommit) {
        try {
            await batch.commit();
            console.log("Legal content collection has been successfully seeded.");
        } catch (error) {
            console.error("Error committing legal content seed batch:", error);
        }
    } else {
        console.log("Legal content already seeded. No action taken.");
    }
}

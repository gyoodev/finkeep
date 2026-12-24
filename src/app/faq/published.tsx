'use client';
import {useContext} from 'react';
import {doc} from 'firebase/firestore';
import {FirebaseContext,useLiveDoc,useMemoFirebase} from '@/firebase';
import type {FaqContent} from '@/lib/types';
export function PublishedQuestions(){
  const db=useContext(FirebaseContext)?.firestore;
  const ref=useMemoFirebase(()=>db?doc(db,'legalContent','faq'):null,[db]);
  const {data}=useLiveDoc<FaqContent>(ref);
  if(!data?.questions?.length)return null;
  return <section className="panel mt-6"><h2>{data.title}</h2>
    {data.questions.map(({question,answer},i)=><details key={i}>
      <summary className="font-semibold cursor-pointer">{question}</summary><p className="hint pt-3 whitespace-pre-wrap">{answer}</p>
    </details>)}
  </section>
}

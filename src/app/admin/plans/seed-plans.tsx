'use client';
import { useState } from 'react';
import { collection, doc, getDocs } from 'firebase/firestore';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { matchesPlanSeed, PLAN_SEEDS } from '@/lib/plan-seed';
import { useAdminWrite } from '../admin-data';

export function SeedPlans() {
  const firestore = useFirestore();
  const write = useAdminWrite();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function seed() {
    if (busy) return;
    setBusy(true);
    try {
      const snapshot = await getDocs(collection(firestore, 'plans'));
      const changes = PLAN_SEEDS.map((seed) => {
        const existing = snapshot.docs.find((item) => matchesPlanSeed(item.data(), seed));
        return {
          ref: existing?.ref ?? doc(collection(firestore, 'plans'), seed.tier),
          op: 'set' as const,
          fields: seed,
        };
      });
      await write('Default plans seeded', changes);
      toast({
        title: 'Plans ready',
        description: 'Free, Pro and Ultra are saved in Firestore.',
      });
    } catch (error) {
      console.error('Could not seed default plans:', error);
      toast({
        title: 'Plans not saved',
        description: 'Check admin access and your connection, then retry.',
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" onClick={() => void seed()} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <Sparkles size={15} />}
      Add default plans
    </Button>
  );
}

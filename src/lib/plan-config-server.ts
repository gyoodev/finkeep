import type { Firestore } from 'firebase-admin/firestore';
import {
  normalizePlanTier,
  resolvePlanPricing,
  type EffectivePlanPricing,
  type PlanTier,
} from '@/lib/plans';

function documentTier(id: string, data: unknown): PlanTier | null {
  if (!data || typeof data !== 'object') return normalizePlanTier(id);
  const record = data as Record<string, unknown>;
  return normalizePlanTier(record.tier) ?? normalizePlanTier(record.name) ?? normalizePlanTier(id);
}

type PlanField = {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
};

/** Read the same publicly readable plans as the pricing cards, without Admin SDK transport. */
async function publicPricing(project: string, tier: PlanTier) {
  const url = new URL(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/plans`,
  );
  const signal = AbortSignal.timeout(8000);
  do {
    const response = await fetch(url, { cache: 'no-store', signal, redirect: 'error' });
    if (!response.ok)
      throw Object.assign(new Error(`Firestore plans HTTP ${response.status}`), { code: response.status });
    const page: {
      documents?: { name: string; fields?: Record<string, PlanField> }[];
      nextPageToken?: string;
    } = await response.json();
    for (const doc of page.documents ?? []) {
      const fields = Object.fromEntries(Object.entries(doc.fields ?? {}).map(([key, value]) => [
        key,
        value.stringValue ?? value.booleanValue ?? value.doubleValue ??
          (value.integerValue === undefined ? undefined : Number(value.integerValue)),
      ]));
      const id = doc.name.split('/').pop()!;
      if (documentTier(id, fields) === tier) return resolvePlanPricing(fields, tier);
    }
    if (!page.nextPageToken) return resolvePlanPricing(null, tier);
    url.searchParams.set('pageToken', page.nextPageToken);
  } while (true);
}

/**
 * Read the admin-managed plan document for a tier so billing period and
 * promotional pricing changes take effect for new checkouts and expiries.
 * Only use catalog defaults after a successful read finds no matching plan.
 */
export async function loadPlanPricing(
  db: Firestore,
  tier: PlanTier,
  project?: string,
): Promise<EffectivePlanPricing> {
  if (tier === 'free') return resolvePlanPricing(null, tier);
  if (project && !process.env.FIRESTORE_EMULATOR_HOST) return publicPricing(project, tier);
  const snapshot = await db.collection('plans').get();
  const match = snapshot.docs.find((doc) => documentTier(doc.id, doc.data()) === tier);
  return resolvePlanPricing(match?.data() ?? null, tier);
}

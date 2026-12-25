import { FieldValue } from 'firebase-admin/firestore';
import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { verifyAdminRequest } from '@/lib/server-auth';
import {
  fetchAssetQuotes,
  normalizeAssetSymbol,
  type AssetQuoteInput,
} from '@/lib/asset-prices';

export async function OPTIONS(request: Request) {
  return preflight(request);
}

export async function POST(request: Request) {
  return withApiCors(request, await refresh(request));
}

type RefreshFailure = { symbol: string; reason: string };

async function refresh(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });

  try {
    const { db } = initializeFirebase();
    const snapshot = await db.collection('assets').get();
    const assets = snapshot.docs.map((entry) => {
      const data = entry.data();
      return {
        ref: entry.ref,
        id: entry.id,
        symbol: typeof data.symbol === 'string' ? data.symbol : entry.id,
        type: typeof data.type === 'string' ? data.type : undefined,
      };
    });
    const refreshedAt = new Date().toISOString();
    if (!assets.length)
      return Response.json({ ok: true, updated: 0, total: 0, failed: [], refreshedAt });

    const inputs: AssetQuoteInput[] = assets.map(({ symbol, type }) => ({ symbol, type }));
    const outcomes = await fetchAssetQuotes(inputs);
    const failed: RefreshFailure[] = [];
    const updates: { ref: (typeof assets)[number]['ref']; price: number }[] = [];

    outcomes.forEach((outcome, index) => {
      const asset = assets[index];
      if (outcome.quote) {
        updates.push({ ref: asset.ref, price: outcome.quote.price });
      } else {
        failed.push({
          symbol: normalizeAssetSymbol(asset.symbol) || asset.symbol || asset.id,
          reason: outcome.error || 'Quote unavailable',
        });
      }
    });

    let updated = 0;
    // Each updated asset also writes an adminEvents document, so commit in
    // chunks well under Firestore's 500-write batch limit.
    for (let start = 0; start < updates.length; start += 200) {
      const chunk = updates.slice(start, start + 200);
      const batch = db.batch();
      for (const update of chunk) {
        batch.set(
          update.ref,
          { price: update.price, updatedAt: FieldValue.serverTimestamp() },
          { merge: true },
        );
        batch.set(db.collection('adminEvents').doc(), {
          actor: admin.uid,
          action: 'Asset price refreshed',
          target: update.ref.path,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
      updated += chunk.length;
    }

    const summary = { updated, total: assets.length, failed, refreshedAt };
    if (!updated) {
      return Response.json(
        {
          ...summary,
          ok: false,
          error:
            failed.length > 0
              ? 'The price provider could not quote any assets. Nothing was changed.'
              : 'No asset prices were updated.',
        },
        { status: 502 },
      );
    }
    return Response.json({ ok: true, ...summary });
  } catch (error) {
    console.error('Asset price refresh failed:', error);
    return Response.json(
      { ok: false, error: 'Asset prices could not be refreshed. Check server configuration and try again.' },
      { status: 502 },
    );
  }
}

import Stripe from 'stripe';
import { getAuth } from 'firebase-admin/auth';
import { initializeFirebase } from '@/app/firebase-admin';
import { preflight, withApiCors } from '@/lib/cors';
import { ACTIVE_SUBSCRIPTION_STATUSES, planName, type PlanTier } from '@/lib/plans';

export async function OPTIONS(request: Request) {
  return preflight(request);
}
export async function POST(request: Request) {
  return withApiCors(request, await billing(request));
}

function priceFor(plan: PlanTier) {
  return plan === 'plus' ? process.env.STRIPE_PLUS_PRICE : process.env.STRIPE_PRO_PRICE;
}

function paidPlanForPrice(priceIds: string[]): PlanTier | null {
  if (process.env.STRIPE_PLUS_PRICE && priceIds.includes(process.env.STRIPE_PLUS_PRICE)) return 'plus';
  if (process.env.STRIPE_PRO_PRICE && priceIds.includes(process.env.STRIPE_PRO_PRICE)) return 'pro';
  return null;
}

async function billing(request: Request) {
  const {
    STRIPE_SECRET_KEY,
    STRIPE_PLUS_PRICE,
    STRIPE_PRO_PRICE,
    STRIPE_WEBHOOK_SECRET,
    SITE_URL,
  } = process.env;
  if (
    !STRIPE_SECRET_KEY ||
    !STRIPE_WEBHOOK_SECRET ||
    !SITE_URL ||
    (!STRIPE_PLUS_PRICE && !STRIPE_PRO_PRICE) ||
    process.env.NEXT_PUBLIC_BILLING !== 'true'
  )
    return Response.json({ error: 'Billing is not configured.' }, { status: 503 });
  const stripe = new Stripe(STRIPE_SECRET_KEY);
  const { db, app } = initializeFirebase();
  const signature = request.headers.get('stripe-signature');
  if (signature) {
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(await request.text(), signature, STRIPE_WEBHOOK_SECRET);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const sub = await stripe.subscriptions.retrieve(event.data.object.id);
      const uid = sub.metadata.uid;
      const tier = paidPlanForPrice(sub.items.data.map((item) => item.price.id));
      const deleted = event.type === 'customer.subscription.deleted';
      const active = !deleted && ACTIVE_SUBSCRIPTION_STATUSES.includes(sub.status);
      // Ignore active subscriptions whose price is not mapped to a plan; always
      // downgrade canceled, unpaid or deleted subscriptions.
      if (uid && (tier || !active)) {
        const plan = active && tier ? tier : 'free';
        const ref = db.collection('subscriptions').doc(uid);
        await db.runTransaction(async (tx) => {
          const previous = (await tx.get(ref)).data();
          if (previous?.created > sub.created) return;
          tx.set(ref, {
            uid,
            created: sub.created,
            customer: sub.customer,
            subscription: sub.id,
            status: deleted ? 'canceled' : sub.status,
            plan,
            tier: plan,
            pro: plan !== 'free',
          });
        });
      }
    }
    if (event.type === 'invoice.paid') {
      const invoice = event.data.object;
      if (invoice.id)
        await db
          .collection('payments')
          .doc(invoice.id)
          .set({
            customer: invoice.customer,
            created: invoice.created,
            amount: invoice.amount_paid,
            currency: invoice.currency,
          });
    }
    return Response.json({ ok: true });
  }
  const identity = await getAuth(app)
    .verifyIdToken(request.headers.get('authorization')?.replace(/^Bearer /, '') || '')
    .catch(() => null);
  if (!identity) return new Response(null, { status: 401 });
  const { uid } = identity;
  const current = (await db.collection('subscriptions').doc(uid).get()).data();
  const url = `${SITE_URL}/dashboard/pricing`;
  if (current?.customer && current.status !== 'canceled') {
    const portal = await stripe.billingPortal.sessions.create({
      customer: current.customer,
      return_url: url,
    });
    return Response.json({ url: portal.url });
  }
  let requested: unknown;
  try {
    requested = (await request.json())?.plan;
  } catch {
    requested = undefined;
  }
  const plan: PlanTier = requested === 'plus' || requested === 'pro' ? requested : 'pro';
  const price = priceFor(plan);
  if (!price)
    return Response.json({ error: `${planName(plan)} checkout is not configured.` }, { status: 503 });
  const session = await stripe.checkout.sessions.create(
    {
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      subscription_data: { metadata: { uid, plan } },
      metadata: { uid, plan },
      customer_email: identity.email,
      success_url: url,
      cancel_url: url,
    },
    { idempotencyKey: `${uid}-${plan}-${Math.floor(Date.now() / 1800000)}` },
  );
  return Response.json({ url: session.url });
}

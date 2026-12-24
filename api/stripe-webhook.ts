import type Stripe from 'stripe';
import { stripe, supabaseAdmin } from './_lib/billing.js';

const ACTIVE_STATUSES = new Set(['active', 'trialing']);

async function syncSubscriptionById(subscriptionId: string) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const businessId = sub.metadata?.businessId || null;
  const priceId = sub.items?.data?.[0]?.price?.id || null;
  const isPro = ACTIVE_STATUSES.has(sub.status);

  const patch = {
    plan_tier: isPro ? 'pro' : 'free',
    subscription_status: sub.status,
    cancel_at_period_end: Boolean(sub.cancel_at_period_end),
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    stripe_price_id: priceId,
  };

  if (businessId) {
    await supabaseAdmin.from('businesses').update(patch).eq('id', businessId);
  } else {
    await supabaseAdmin
      .from('businesses')
      .update(patch)
      .eq('stripe_customer_id', customerId);
  }
}

export async function POST(request: Request): Promise<Response> {
  const signature = request.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return Response.json({ error: 'Missing signature or webhook secret.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid signature';
    return Response.json({ error: `Webhook Error: ${msg}` }, { status: 400 });
  }

  const { data: existing } = await supabaseAdmin
    .from('stripe_webhook_events')
    .select('event_id')
    .eq('event_id', event.id)
    .maybeSingle();

  if (existing) {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status !== 'unpaid' && session.subscription) {
          const subId =
            typeof session.subscription === 'string'
              ? session.subscription
              : session.subscription.id;
          await syncSubscriptionById(subId);
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        await syncSubscriptionById(sub.id);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === 'string'
            ? invoice.customer
            : invoice.customer?.id;
        if (customerId) {
          await supabaseAdmin
            .from('businesses')
            .update({ subscription_status: 'past_due' })
            .eq('stripe_customer_id', customerId);
        }
        break;
      }

      default:
        break;
    }

    const { error: insertErr } = await supabaseAdmin.from('stripe_webhook_events').insert({
      event_id: event.id,
      event_type: event.type,
    });

    if (insertErr && insertErr.code === '23505') {
      return Response.json({ received: true, duplicate: true });
    }

    return Response.json({ received: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Webhook handler failed.';
    return Response.json({ error: msg }, { status: 500 });
  }
}
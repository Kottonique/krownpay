import {
  stripe,
  supabaseAdmin,
  PRICE_ALLOWLIST,
  getAppUrl,
  requireAuthenticatedUser,
  getUserBusiness,
} from './_lib/billing.js';

export async function POST(request: Request): Promise<Response> {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return Response.json({ error: 'Stripe secret key is not configured.' }, { status: 500 });
    }

    const user = await requireAuthenticatedUser(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      billingInterval?: 'monthly' | 'annual';
    };
    const interval = body.billingInterval === 'annual' ? 'annual' : 'monthly';
    const priceId = PRICE_ALLOWLIST[interval];

    if (!priceId) {
      return Response.json(
        { error: `Stripe ${interval} price ID is not configured.` },
        { status: 500 }
      );
    }

    const biz = await getUserBusiness(user.id);
    if (!biz) {
      return Response.json(
        { error: 'Please finish setting up your business before upgrading.' },
        { status: 400 }
      );
    }

    let customerId = biz.stripe_customer_id as string | null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: biz.business_name,
        metadata: { businessId: biz.id, userId: user.id },
      });
      customerId = customer.id;

      await supabaseAdmin
        .from('businesses')
        .update({ stripe_customer_id: customerId })
        .eq('id', biz.id);
    }

    const appUrl = getAppUrl();
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: biz.id,
      metadata: { businessId: biz.id, userId: user.id },
      subscription_data: {
        metadata: { businessId: biz.id, userId: user.id },
      },
      allow_promotion_codes: true,
      success_url: `${appUrl}/?checkout=success`,
      cancel_url: `${appUrl}/#pricing`,
    });

    return Response.json({ url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to start checkout.';
    return Response.json({ error: message }, { status: 500 });
  }
}
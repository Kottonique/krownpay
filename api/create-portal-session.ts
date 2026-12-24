import {
  stripe,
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

    const biz = await getUserBusiness(user.id);
    if (!biz?.stripe_customer_id) {
      return Response.json({ error: 'No active billing profile found.' }, { status: 400 });
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: biz.stripe_customer_id,
      return_url: getAppUrl(),
    });

    return Response.json({ url: portalSession.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to open billing portal.';
    return Response.json({ error: message }, { status: 500 });
  }
}
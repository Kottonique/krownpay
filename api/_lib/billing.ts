import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');

export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SECRET_KEY || ''
);

export const PRICE_ALLOWLIST: Record<'monthly' | 'annual', string> = {
  monthly: process.env.STRIPE_PRICE_PRO_MONTHLY || '',
  annual: process.env.STRIPE_PRICE_PRO_ANNUAL || '',
};

export function getAppUrl(): string {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export async function requireAuthenticatedUser(request: Request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function getUserBusiness(userId: string) {
  const { data, error } = await supabaseAdmin
    .from('businesses')
    .select(
      'id, owner_user_id, business_name, entity_type, state, tax_reserve_pct, plan_tier, subscription_status, cancel_at_period_end, stripe_customer_id, stripe_subscription_id, stripe_price_id'
    )
    .eq('owner_user_id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}
import {
  supabaseAdmin,
  requireAuthenticatedUser,
  getUserBusiness,
} from './_lib/billing.js';

async function resolveContractorId(
  businessId: string,
  contractorId: unknown,
  contractorName: unknown
): Promise<string | null> {
  if (typeof contractorId === 'string' && contractorId) {
    const { data } = await supabaseAdmin
      .from('contractors')
      .select('id')
      .eq('id', contractorId)
      .eq('business_id', businessId)
      .maybeSingle();
    if (data?.id) return data.id;
  }

  const target = String(contractorName || '').toLowerCase().trim();
  if (!target) return null;

  const { data: rows } = await supabaseAdmin
    .from('contractors')
    .select('id, full_name')
    .eq('business_id', businessId)
    .eq('status', 'active');

  const list = rows || [];
  const exact = list.find((c) => c.full_name.toLowerCase().trim() === target);
  if (exact) return exact.id;

  const partial = list.filter((c) => c.full_name.toLowerCase().includes(target));
  return partial.length === 1 ? partial[0].id : null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireAuthenticatedUser(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const biz = await getUserBusiness(user.id);
    if (!biz) {
      return Response.json({ error: 'Business profile not found.' }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      logId?: string;
      decision?: 'confirm' | 'cancel';
    };

    if (!body.logId || (body.decision !== 'confirm' && body.decision !== 'cancel')) {
      return Response.json({ error: 'Invalid confirmation request.' }, { status: 400 });
    }

    const { data: logRow, error: fetchErr } = await supabaseAdmin
      .from('ai_action_logs')
      .select('*')
      .eq('id', body.logId)
      .eq('business_id', biz.id)
      .maybeSingle();

    if (fetchErr || !logRow) {
      return Response.json({ error: 'Draft action not found.' }, { status: 404 });
    }

    if (logRow.status !== 'draft') {
      return Response.json(
        { error: `This action was already ${logRow.status}.` },
        { status: 409 }
      );
    }

    if (body.decision === 'cancel') {
      await supabaseAdmin
        .from('ai_action_logs')
        .update({ status: 'cancelled' })
        .eq('id', logRow.id);

      return Response.json({ ok: true, status: 'cancelled', summary: 'Draft discarded.' });
    }

    const payload = (logRow.draft_payload || {}) as Record<string, unknown>;
    let summary = 'Saved.';

    if (logRow.action_type === 'add_contractor') {
      if (biz.plan_tier !== 'pro') {
        const { count } = await supabaseAdmin
          .from('contractors')
          .select('id', { count: 'exact', head: true })
          .eq('business_id', biz.id)
          .eq('status', 'active');

        if ((count || 0) >= 2) {
          return Response.json(
            {
              error:
                'Free Starter includes up to 2 active contractors. Upgrade to Founder Pro to add more.',
            },
            { status: 403 }
          );
        }
      }

      const fullName = String(payload.full_name || '').trim();
      if (!fullName) {
        return Response.json({ error: 'Contractor name is missing.' }, { status: 400 });
      }

      const { error } = await supabaseAdmin.from('contractors').insert({
        business_id: biz.id,
        full_name: fullName,
        role_title: payload.role_title ? String(payload.role_title).trim() : null,
        email: payload.email ? String(payload.email).trim() : null,
        payment_method: payload.payment_method ? String(payload.payment_method).trim() : 'ACH',
        w9_received: Boolean(payload.w9_received),
        status: 'active',
      });
      if (error) return Response.json({ error: error.message }, { status: 500 });
      summary = `Added contractor ${fullName}.`;
    } else if (logRow.action_type === 'log_contractor_payment') {
      const contractorId = await resolveContractorId(
        biz.id,
        payload.contractor_id,
        payload.contractor_name
      );
      if (!contractorId) {
        return Response.json(
          { error: 'Contractor not found in your active roster. Add them first.' },
          { status: 400 }
        );
      }

      const amount = Number(payload.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return Response.json({ error: 'Invalid payment amount.' }, { status: 400 });
      }

      const { error } = await supabaseAdmin.from('contractor_payments').insert({
        business_id: biz.id,
        contractor_id: contractorId,
        amount: Math.round(amount * 100) / 100,
        payment_date:
          typeof payload.payment_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.payment_date)
            ? payload.payment_date
            : new Date().toISOString().slice(0, 10),
        payment_method: payload.payment_method ? String(payload.payment_method).trim() : 'ACH',
        notes: payload.notes ? String(payload.notes).trim() : null,
      });
      if (error) return Response.json({ error: error.message }, { status: 500 });
      summary = `Logged $${(Math.round(amount * 100) / 100).toFixed(2)} payment to ${
        payload.contractor_name || 'contractor'
      }.`;
    } else if (logRow.action_type === 'log_owner_draw') {
      const amount = Number(payload.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return Response.json({ error: 'Invalid draw amount.' }, { status: 400 });
      }

      const rounded = Math.round(amount * 100) / 100;
      const taxPct = Number(biz.tax_reserve_pct) || 25;
      const taxReserve = Math.round(rounded * taxPct) / 100;

      const { error } = await supabaseAdmin.from('owner_draws').insert({
        business_id: biz.id,
        amount: rounded,
        draw_date:
          typeof payload.draw_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.draw_date)
            ? payload.draw_date
            : new Date().toISOString().slice(0, 10),
        tax_reserve_amount: taxReserve,
        notes: payload.notes ? String(payload.notes).trim() : null,
      });
      if (error) return Response.json({ error: error.message }, { status: 500 });
      summary = `Logged $${rounded.toFixed(2)} owner’s draw ($${taxReserve.toFixed(2)} tax reserve).`;
    } else if (logRow.action_type === 'mark_w9_received') {
      const contractorId = await resolveContractorId(
        biz.id,
        payload.contractor_id,
        payload.contractor_name
      );
      if (!contractorId) {
        return Response.json(
          { error: 'Contractor not found in your active roster.' },
          { status: 400 }
        );
      }

      const received = Boolean(payload.w9_received);
      const { error } = await supabaseAdmin
        .from('contractors')
        .update({ w9_received: received })
        .eq('id', contractorId)
        .eq('business_id', biz.id);
      if (error) return Response.json({ error: error.message }, { status: 500 });
      summary = `Updated W-9 status for ${payload.contractor_name || 'contractor'} to ${
        received ? 'Received' : 'Missing'
      }.`;
    } else {
      return Response.json({ error: 'Unsupported action type.' }, { status: 400 });
    }

    await supabaseAdmin
      .from('ai_action_logs')
      .update({
        status: 'confirmed',
        confirmed_at: new Date().toISOString(),
      })
      .eq('id', logRow.id);

    return Response.json({ ok: true, status: 'confirmed', summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to confirm draft.';
    return Response.json({ error: message }, { status: 500 });
  }
}
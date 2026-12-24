import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import {
  supabaseAdmin,
  requireAuthenticatedUser,
  getUserBusiness,
} from './_lib/billing.js';

const FREE_MONTHLY_DRAFT_LIMIT = 15;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'add_contractor',
    description: 'Draft adding a new 1099 independent contractor to the roster.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        full_name: { type: Type.STRING, description: 'Full legal or display name' },
        role_title: { type: Type.STRING, description: 'Role such as Designer, Editor, Assistant' },
        email: { type: Type.STRING, description: 'Contractor email if provided' },
        payment_method: {
          type: Type.STRING,
          description: 'Preferred payment method such as ACH, Zelle, Venmo, Cash App, Check, or PayPal',
        },
        w9_received: { type: Type.BOOLEAN, description: 'Whether a signed W-9 has already been collected' },
      },
      required: ['full_name'],
    },
  },
  {
    name: 'log_contractor_payment',
    description: 'Draft logging a payment made to an existing 1099 contractor.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        contractor_name: { type: Type.STRING, description: 'Name of the contractor being paid' },
        amount: { type: Type.NUMBER, description: 'Dollar amount paid (positive number)' },
        payment_date: { type: Type.STRING, description: 'YYYY-MM-DD date; omit for today' },
        payment_method: { type: Type.STRING, description: 'ACH, Zelle, Venmo, Cash App, Check, PayPal, etc.' },
        notes: { type: Type.STRING, description: 'Short memo describing the work or invoice' },
      },
      required: ['contractor_name', 'amount'],
    },
  },
  {
    name: 'log_owner_draw',
    description: 'Draft logging an owner draw (pay taken by the founder) with automatic tax reserve math.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        amount: { type: Type.NUMBER, description: 'Gross dollar amount of the owner draw' },
        draw_date: { type: Type.STRING, description: 'YYYY-MM-DD date; omit for today' },
        notes: { type: Type.STRING, description: 'Optional note or transfer reference' },
      },
      required: ['amount'],
    },
  },
  {
    name: 'mark_w9_received',
    description: 'Draft updating whether a contractor has submitted their signed W-9 form.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        contractor_name: { type: Type.STRING, description: 'Name of the contractor' },
        w9_received: { type: Type.BOOLEAN, description: 'true if W-9 received, false if missing' },
      },
      required: ['contractor_name'],
    },
  },
];

function safeDate(value: unknown): string {
  if (typeof value === 'string' && ISO_DATE_RE.test(value.trim())) {
    return value.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function matchContractor(
  rawName: string,
  contractors: Array<{ id: string; full_name: string; payment_method: string }>
) {
  const target = rawName.toLowerCase().trim();
  if (!target) return null;

  const exact = contractors.find((c) => c.full_name.toLowerCase().trim() === target);
  if (exact) return exact;

  const partial = contractors.filter((c) => c.full_name.toLowerCase().includes(target));
  return partial.length === 1 ? partial[0] : null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return Response.json({ error: 'GEMINI_API_KEY is not configured.' }, { status: 500 });
    }

    const user = await requireAuthenticatedUser(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const biz = await getUserBusiness(user.id);
    if (!biz) {
      return Response.json({ error: 'Business profile not found.' }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as { message?: string };
    const message = (body.message || '').trim();
    if (!message) {
      return Response.json({ error: 'Please enter a message.' }, { status: 400 });
    }

    // Check Free Starter monthly draft allowance
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const { count: monthlyCount } = await supabaseAdmin
      .from('ai_action_logs')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', biz.id)
      .gte('created_at', monthStart);

    const usedThisMonth = monthlyCount || 0;
    if (biz.plan_tier !== 'pro' && usedThisMonth >= FREE_MONTHLY_DRAFT_LIMIT) {
      return Response.json(
        {
          error: `You have used all ${FREE_MONTHLY_DRAFT_LIMIT} Free Starter AI drafts this month. Upgrade to Founder Pro for unlimited Draft Mode actions.`,
        },
        { status: 403 }
      );
    }

    const { data: rosterData } = await supabaseAdmin
      .from('contractors')
      .select('id, full_name, payment_method, w9_received, status')
      .eq('business_id', biz.id)
      .eq('status', 'active')
      .order('full_name', { ascending: true });

    const roster = rosterData || [];
    const today = new Date().toISOString().slice(0, 10);
    const taxPct = Number(biz.tax_reserve_pct) || 25;

    const systemInstruction = [
      `You are the KrownPay AI Payroll Co-Pilot for "${biz.business_name}" (${biz.entity_type}, ${biz.state}).`,
      `Today's date is ${today}. Default owner-draw tax reserve rate is ${taxPct}%.`,
      `Active 1099 contractors: ${
        roster.length
          ? roster.map((c) => `${c.full_name} (method: ${c.payment_method}, W-9: ${c.w9_received ? 'yes' : 'missing'})`).join('; ')
          : 'none yet'
      }.`,
      'Whenever the user asks to add a contractor, log a contractor payment, log an owner draw, or update W-9 status, call the matching tool to create a Draft Mode action for user approval.',
      'For general questions about 1099 tracking, owner draws, or tax reserves, answer clearly and concisely in plain English, noting when rules vary by state or tax situation and that KrownPay is a tracking tool rather than formal tax advice.',
    ].join('\n');

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: message,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
        temperature: 0.2,
      },
    });

    const call = response.functionCalls?.[0];
    if (!call || !call.name) {
      return Response.json({
        reply:
          response.text ||
          'I could not match that to a draft action. Try something like "Log a $400 owner draw" or "Add Maya Chen as Designer via Zelle."',
        draft: null,
        remainingFreeDrafts:
          biz.plan_tier === 'pro' ? null : Math.max(0, FREE_MONTHLY_DRAFT_LIMIT - usedThisMonth),
      });
    }

    const args = (call.args || {}) as Record<string, unknown>;
    let draftPayload: Record<string, unknown> = {};
    let replyText = '';

    if (call.name === 'add_contractor') {
      const fullName = String(args.full_name || '').trim();
      if (!fullName) {
        return Response.json({ reply: 'Please include the contractor name to draft.', draft: null });
      }
      const atCap = biz.plan_tier !== 'pro' && roster.length >= 2;
      draftPayload = {
        full_name: fullName,
        role_title: args.role_title ? String(args.role_title).trim() : '',
        email: args.email ? String(args.email).trim() : '',
        payment_method: args.payment_method ? String(args.payment_method).trim() : 'ACH',
        w9_received: Boolean(args.w9_received),
        warning: atCap
          ? 'Free Starter allows up to 2 active contractors. Upgrade to Founder Pro before confirming.'
          : null,
      };
      replyText = `Drafted a new contractor profile for ${fullName}. Review and tap Confirm & Save to add them.`;
    } else if (call.name === 'log_contractor_payment') {
      const rawName = String(args.contractor_name || '').trim();
      const amount = Number(args.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return Response.json({
          reply: 'Please give a positive dollar amount for the contractor payment.',
          draft: null,
        });
      }
      const matched = matchContractor(rawName, roster);
      draftPayload = {
        contractor_id: matched?.id || null,
        contractor_name: matched?.full_name || rawName,
        amount: Math.round(amount * 100) / 100,
        payment_date: safeDate(args.payment_date),
        payment_method: args.payment_method
          ? String(args.payment_method).trim()
          : matched?.payment_method || 'ACH',
        notes: args.notes ? String(args.notes).trim() : '',
        warning: matched
          ? null
          : `Could not uniquely match "${rawName}" to your active roster. Add them first or type the exact name.`,
      };
      replyText = `Drafted a $${(draftPayload.amount as number).toFixed(2)} payment to ${draftPayload.contractor_name}. Nothing is saved until you confirm.`;
    } else if (call.name === 'log_owner_draw') {
      const amount = Number(args.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return Response.json({
          reply: 'Please give a positive dollar amount for the owner draw.',
          draft: null,
        });
      }
      const rounded = Math.round(amount * 100) / 100;
      const taxReserve = Math.round(rounded * taxPct) / 100;
      draftPayload = {
        amount: rounded,
        draw_date: safeDate(args.draw_date),
        tax_reserve_pct: taxPct,
        tax_reserve_amount: taxReserve,
        notes: args.notes ? String(args.notes).trim() : '',
      };
      replyText = `Drafted a $${rounded.toFixed(2)} owner’s draw with a recommended $${taxReserve.toFixed(2)} tax set-aside (${taxPct}%). Tap Confirm & Save when ready.`;
    } else if (call.name === 'mark_w9_received') {
      const rawName = String(args.contractor_name || '').trim();
      const matched = matchContractor(rawName, roster);
      const received = args.w9_received === undefined ? true : Boolean(args.w9_received);
      draftPayload = {
        contractor_id: matched?.id || null,
        contractor_name: matched?.full_name || rawName,
        w9_received: received,
        warning: matched ? null : `Could not uniquely match "${rawName}" to an active contractor.`,
      };
      replyText = `Drafted W-9 status update for ${draftPayload.contractor_name} → ${
        received ? 'Received' : 'Missing'
      }.`;
    } else {
      return Response.json({
        reply: 'I did not recognize that action. Try logging a payment, owner draw, contractor, or W-9 update.',
        draft: null,
      });
    }

    const { data: savedDraft, error: logErr } = await supabaseAdmin
      .from('ai_action_logs')
      .insert({
        business_id: biz.id,
        user_prompt: message,
        action_type: call.name,
        draft_payload: draftPayload,
        status: 'draft',
      })
      .select('*')
      .single();

    if (logErr) {
      return Response.json({ error: logErr.message }, { status: 500 });
    }

    return Response.json({
      reply: replyText,
      draft: savedDraft,
      remainingFreeDrafts:
        biz.plan_tier === 'pro'
          ? null
          : Math.max(0, FREE_MONTHLY_DRAFT_LIMIT - (usedThisMonth + 1)),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Co-Pilot error.';
    return Response.json({ error: message }, { status: 500 });
  }
}
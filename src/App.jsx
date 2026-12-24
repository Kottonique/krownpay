import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  Loader2,
  LogOut,
  Plus,
  Printer,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import KrownPayLanding from './KrownPayLanding.jsx';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const PENDING_PLAN_KEY = 'kp_pending_interval';
const STATE_THRESHOLD = 600;
const FEDERAL_THRESHOLD = 2000;
const PAYMENT_METHODS = ['ACH', 'Zelle', 'Venmo', 'Cash App', 'Check', 'PayPal', 'Cash'];
const ENTITY_TYPES = ['Sole Prop', 'LLC', 'S-Corp', 'Partnership'];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function money(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function getFreshAccessToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

async function startStripeCheckout(billingInterval = 'monthly') {
  const token = await getFreshAccessToken();
  if (!token) throw new Error('Please sign in again.');

  const res = await fetch('/api/create-checkout-session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ billingInterval }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not launch checkout.');
  window.location.href = data.url;
}

async function openBillingPortal() {
  const token = await getFreshAccessToken();
  if (!token) throw new Error('Please sign in again.');

  const res = await fetch('/api/create-portal-session', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not open billing portal.');
  window.location.href = data.url;
}

function formatActionLabel(type) {
  const map = {
    add_contractor: 'Add 1099 Contractor',
    log_contractor_payment: 'Log Contractor Payment',
    log_owner_draw: 'Log Owner’s Draw',
    mark_w9_received: 'Update W-9 Status',
  };
  return map[type] || type;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState(null); // null | 'signin' | 'signup'
  const [business, setBusiness] = useState(null);
  const [bizLoaded, setBizLoaded] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setBusiness(null);
        setBizLoaded(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const loadBusiness = useCallback(async (userId) => {
    if (!supabase || !userId) return;
    const { data } = await supabase
      .from('businesses')
      .select('*')
      .eq('owner_user_id', userId)
      .maybeSingle();
    setBusiness(data || null);
    setBizLoaded(true);
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      loadBusiness(session.user.id);
    }
  }, [session?.user?.id, loadBusiness]);

  if (!supabase) {
    return (
      <div className="min-h-screen bg-onyx text-platinum flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-onyx-card border border-crimson/60 rounded-2xl p-6 space-y-3 text-center">
          <img src="/logo.png" alt="KrownPay" className="w-12 h-12 mx-auto object-contain" />
          <h1 className="font-display text-xl text-champagne">Environment Keys Missing</h1>
          <p className="text-sm text-platinum-muted">
            Add <code className="text-champagne">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-champagne">VITE_SUPABASE_ANON_KEY</code> to your{' '}
            <code className="text-champagne">.env.local</code> file (or Vercel settings), then
            restart the server.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady || (session && !bizLoaded)) {
    return (
      <div className="min-h-screen bg-onyx text-platinum flex flex-col items-center justify-center gap-3">
        <img src="/logo.png" alt="KrownPay" className="w-12 h-12 object-contain animate-pulse" />
        <p className="text-xs uppercase tracking-widest text-platinum-muted">Loading KrownPay…</p>
      </div>
    );
  }

  if (!session) {
    if (authMode) {
      return (
        <AuthScreen
          mode={authMode}
          setMode={setAuthMode}
          onBack={() => setAuthMode(null)}
        />
      );
    }

    return (
      <KrownPayLanding
        onGetStarted={() => setAuthMode('signup')}
        onSignIn={() => setAuthMode('signin')}
        onSelectPlan={(interval) => {
          sessionStorage.setItem(PENDING_PLAN_KEY, interval);
          setAuthMode('signup');
        }}
      />
    );
  }

  if (!business) {
    return (
      <BusinessSetupScreen
        userId={session.user.id}
        onCreated={(created) => setBusiness(created)}
      />
    );
  }

  return (
    <DashboardShell
      session={session}
      business={business}
      onBusinessChange={setBusiness}
      reloadBusiness={() => loadBusiness(session.user.id)}
    />
  );
}

function AuthScreen({ mode, setMode, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({ email, password });
        if (signUpErr) throw signUpErr;
        if (!data.session) {
          setNotice('Account created! Check your email to confirm your address before signing in.');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw signInErr;
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-onyx text-platinum flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-onyx-card border border-champagne/30 rounded-2xl p-8 space-y-6 shadow-2xl shadow-crimson/10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-platinum-muted hover:text-champagne transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>

        <div className="text-center space-y-2">
          <img src="/logo.png" alt="KrownPay" className="w-14 h-14 mx-auto object-contain" />
          <h1 className="font-display text-2xl font-bold tracking-wider text-champagne">
            {mode === 'signup' ? 'Create Your Vault' : 'Welcome Back'}
          </h1>
          <p className="text-xs text-platinum-muted">
            {mode === 'signup'
              ? 'Launch your Free Starter account in under a minute.'
              : 'Sign in to manage contractors, draws, and tax reserves.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourbusiness.com"
              className="w-full px-4 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 outline-none text-sm text-platinum"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-4 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 outline-none text-sm text-platinum"
            />
          </div>

          {error && (
            <p className="text-xs text-platinum bg-crimson/25 border border-crimson rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-xs text-champagne bg-champagne/10 border border-champagne/30 rounded-lg px-3 py-2">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum font-display text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signup' ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-platinum-muted">
          {mode === 'signup' ? 'Already have an account?' : 'New to KrownPay?'}{' '}
          <button
            type="button"
            onClick={() => {
              setError('');
              setNotice('');
              setMode(mode === 'signup' ? 'signin' : 'signup');
            }}
            className="text-champagne hover:underline cursor-pointer"
          >
            {mode === 'signup' ? 'Sign In' : 'Start Free'}
          </button>
        </p>
      </div>
    </div>
  );
}

function BusinessSetupScreen({ userId, onCreated }) {
  const [businessName, setBusinessName] = useState('');
  const [entityType, setEntityType] = useState('LLC');
  const [stateCode, setStateCode] = useState('TX');
  const [taxPct, setTaxPct] = useState(25);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data, error: insErr } = await supabase
        .from('businesses')
        .insert({
          owner_user_id: userId,
          business_name: businessName.trim(),
          entity_type: entityType,
          state: stateCode.trim().toUpperCase().slice(0, 2) || 'TX',
          tax_reserve_pct: Math.min(45, Math.max(10, Number(taxPct) || 25)),
        })
        .select('*')
        .single();
      if (insErr) throw insErr;
      onCreated(data);
    } catch (err) {
      setError(err.message || 'Could not save your business profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-onyx text-platinum flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-onyx-card border border-champagne/30 rounded-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <img src="/logo.png" alt="KrownPay" className="w-14 h-14 mx-auto object-contain" />
          <h1 className="font-display text-2xl font-bold text-champagne tracking-wider">
            Set Up Your Business
          </h1>
          <p className="text-xs text-platinum-muted">
            Personalize your 1099 tracker and automatic owner’s draw tax reserve math.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
              Business Name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g., My Studio LLC"
              className="w-full px-4 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 outline-none text-sm text-platinum"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
                Entity Type
              </label>
              <select
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 outline-none text-sm text-platinum"
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
                State (2-letter)
              </label>
              <input
                type="text"
                required
                maxLength={2}
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value.toUpperCase())}
                placeholder="TX"
                className="w-full px-4 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 outline-none text-sm text-platinum uppercase"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="uppercase tracking-widest text-platinum-muted">
                Default Tax Reserve %
              </span>
              <span className="font-display font-bold text-champagne">{taxPct}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={45}
              step={1}
              value={taxPct}
              onChange={(e) => setTaxPct(Number(e.target.value))}
              className="w-full accent-crimson cursor-pointer"
            />
            <p className="text-[11px] text-platinum-muted">
              Common solo-founder rule of thumb is ~25%–30%; adjust anytime in Settings.
            </p>
          </div>

          {error && (
            <p className="text-xs text-platinum bg-crimson/25 border border-crimson rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum font-display text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Open My Dashboard
          </button>
        </form>
      </div>
    </div>
  );
}

function DashboardShell({ session, business, onBusinessChange, reloadBusiness }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [contractors, setContractors] = useState([]);
  const [payments, setPayments] = useState([]);
  const [draws, setDraws] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null); // { type: 'gold'|'error'|'ok', text: string }
  const [billingBusy, setBillingBusy] = useState(false);
  const [pendingInterval, setPendingInterval] = useState(() =>
    sessionStorage.getItem(PENDING_PLAN_KEY)
  );

  // Forms
  const [cForm, setCForm] = useState({
    full_name: '',
    role_title: '',
    email: '',
    payment_method: 'ACH',
    w9_received: false,
  });
  const [pForm, setPForm] = useState({
    contractor_id: '',
    amount: '',
    payment_date: todayIso(),
    payment_method: 'ACH',
    notes: '',
  });
  const [dForm, setDForm] = useState({
    amount: '',
    draw_date: todayIso(),
    notes: '',
  });
  const [sForm, setSForm] = useState({
    business_name: business.business_name,
    entity_type: business.entity_type,
    state: business.state,
    tax_reserve_pct: Number(business.tax_reserve_pct),
  });

  // AI Co-Pilot
  const [aiInput, setAiInput] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [confirmBusyId, setConfirmBusyId] = useState(null);

  const loadAllData = useCallback(async () => {
    const [cRes, pRes, dRes, aRes] = await Promise.all([
      supabase
        .from('contractors')
        .select('*')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('contractor_payments')
        .select('*')
        .eq('business_id', business.id)
        .order('payment_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('owner_draws')
        .select('*')
        .eq('business_id', business.id)
        .order('draw_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('ai_action_logs')
        .select('*')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (cRes.data) setContractors(cRes.data);
    if (pRes.data) setPayments(pRes.data);
    if (dRes.data) setDraws(dRes.data);
    if (aRes.data) setAiLogs(aRes.data);
    setLoading(false);
  }, [business.id]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    setSForm({
      business_name: business.business_name,
      entity_type: business.entity_type,
      state: business.state,
      tax_reserve_pct: Number(business.tax_reserve_pct),
    });
  }, [business]);

  // Poll briefly after Stripe Checkout return so webhook updates plan_tier
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') !== 'success') return;

    sessionStorage.removeItem(PENDING_PLAN_KEY);
    setPendingInterval(null);
    setBanner({ type: 'gold', text: 'Finalizing your Founder Pro upgrade with Stripe…' });

    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      await reloadBusiness();
      await loadAllData();
      if (attempts >= 5) {
        clearInterval(timer);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [reloadBusiness, loadAllData]);

  useEffect(() => {
    if (business.plan_tier === 'pro' && banner?.text?.startsWith('Finalizing')) {
      setBanner({ type: 'ok', text: 'Welcome to Founder Pro! Unlimited contractors & AI drafts are unlocked.' });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [business.plan_tier, banner?.text]);

  const currentYear = new Date().getFullYear();
  const isPro = business.plan_tier === 'pro';
  const activeContractors = useMemo(
    () => contractors.filter((c) => c.status === 'active'),
    [contractors]
  );

  const contractorMap = useMemo(() => {
    const m = {};
    for (const c of contractors) m[c.id] = c;
    return m;
  }, [contractors]);

  const ytdByContractor = useMemo(() => {
    const totals = {};
    for (const p of payments) {
      if (Number(String(p.payment_date).slice(0, 4)) === currentYear) {
        totals[p.contractor_id] = (totals[p.contractor_id] || 0) + Number(p.amount);
      }
    }
    return totals;
  }, [payments, currentYear]);

  const totalPaidYtd = useMemo(
    () =>
      payments
        .filter((p) => Number(String(p.payment_date).slice(0, 4)) === currentYear)
        .reduce((acc, p) => acc + Number(p.amount), 0),
    [payments, currentYear]
  );

  const totalDrawsYtd = useMemo(
    () =>
      draws
        .filter((d) => Number(String(d.draw_date).slice(0, 4)) === currentYear)
        .reduce((acc, d) => acc + Number(d.amount), 0),
    [draws, currentYear]
  );

  const totalTaxReserveYtd = useMemo(
    () =>
      draws
        .filter((d) => Number(String(d.draw_date).slice(0, 4)) === currentYear)
        .reduce((acc, d) => acc + Number(d.tax_reserve_amount), 0),
    [draws, currentYear]
  );

  const missingW9Count = activeContractors.filter((c) => !c.w9_received).length;
  const pendingDrafts = aiLogs.filter((l) => l.status === 'draft');

  const thresholdAlerts = useMemo(
    () =>
      activeContractors.filter((c) => {
        const ytd = ytdByContractor[c.id] || 0;
        return ytd >= STATE_THRESHOLD;
      }),
    [activeContractors, ytdByContractor]
  );

  async function handleUpgrade(interval = 'monthly') {
    setBillingBusy(true);
    setBanner(null);
    try {
      sessionStorage.removeItem(PENDING_PLAN_KEY);
      setPendingInterval(null);
      await startStripeCheckout(interval);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      setBillingBusy(false);
    }
  }

  async function handlePortal() {
    setBillingBusy(true);
    setBanner(null);
    try {
      await openBillingPortal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
      setBillingBusy(false);
    }
  }

  async function handleAddContractor(e) {
    e.preventDefault();
    setBanner(null);
    if (!isPro && activeContractors.length >= 2) {
      setBanner({
        type: 'gold',
        text: 'Free Starter includes up to 2 active contractors. Upgrade to Founder Pro to add more.',
      });
      return;
    }

    const { error } = await supabase.from('contractors').insert({
      business_id: business.id,
      full_name: cForm.full_name.trim(),
      role_title: cForm.role_title.trim() || null,
      email: cForm.email.trim() || null,
      payment_method: cForm.payment_method,
      w9_received: cForm.w9_received,
      status: 'active',
    });

    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    setCForm({ full_name: '', role_title: '', email: '', payment_method: 'ACH', w9_received: false });
    setBanner({ type: 'ok', text: 'Contractor added to your roster.' });
    await loadAllData();
  }

  async function toggleW9(contractor) {
    const { error } = await supabase
      .from('contractors')
      .update({ w9_received: !contractor.w9_received })
      .eq('id', contractor.id);
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    await loadAllData();
  }

  async function toggleArchive(contractor) {
    const nextStatus = contractor.status === 'active' ? 'archived' : 'active';
    if (nextStatus === 'active' && !isPro && activeContractors.length >= 2) {
      setBanner({
        type: 'gold',
        text: 'Free Starter allows 2 active contractors. Archive one or upgrade to Founder Pro.',
      });
      return;
    }
    const { error } = await supabase
      .from('contractors')
      .update({ status: nextStatus })
      .eq('id', contractor.id);
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    await loadAllData();
  }

  async function handleDeleteContractor(contractor) {
    if (
      !window.confirm(
        `Permanently delete ${contractor.full_name} and all their payment history? Consider Archive instead to keep tax records.`
      )
    ) {
      return;
    }
    const { error } = await supabase.from('contractors').delete().eq('id', contractor.id);
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    await loadAllData();
  }

  async function handleAddPayment(e) {
    e.preventDefault();
    setBanner(null);
    const amount = Number(pForm.amount);
    if (!pForm.contractor_id || !Number.isFinite(amount) || amount <= 0) {
      setBanner({ type: 'error', text: 'Choose a contractor and enter a positive amount.' });
      return;
    }

    const { error } = await supabase.from('contractor_payments').insert({
      business_id: business.id,
      contractor_id: pForm.contractor_id,
      amount: Math.round(amount * 100) / 100,
      payment_date: pForm.payment_date || todayIso(),
      payment_method: pForm.payment_method,
      notes: pForm.notes.trim() || null,
    });
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    setPForm((prev) => ({ ...prev, amount: '', notes: '' }));
    setBanner({ type: 'ok', text: `Logged ${money(amount)} contractor payment.` });
    await loadAllData();
  }

  async function handleDeletePayment(id) {
    if (!window.confirm('Delete this payment record?')) return;
    const { error } = await supabase.from('contractor_payments').delete().eq('id', id);
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    await loadAllData();
  }

  async function handleAddDraw(e) {
    e.preventDefault();
    setBanner(null);
    const amount = Number(dForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setBanner({ type: 'error', text: 'Enter a positive draw amount.' });
      return;
    }

    const pct = Number(business.tax_reserve_pct) || 25;
    const reserve = Math.round(amount * pct) / 100;
    const { error } = await supabase.from('owner_draws').insert({
      business_id: business.id,
      amount: Math.round(amount * 100) / 100,
      draw_date: dForm.draw_date || todayIso(),
      tax_reserve_amount: reserve,
      notes: dForm.notes.trim() || null,
    });
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    setDForm({ amount: '', draw_date: todayIso(), notes: '' });
    setBanner({ type: 'ok', text: `Logged ${money(amount)} draw (${money(reserve)} tax reserve).` });
    await loadAllData();
  }

  async function handleDeleteDraw(id) {
    if (!window.confirm('Delete this owner draw record?')) return;
    const { error } = await supabase.from('owner_draws').delete().eq('id', id);
    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    await loadAllData();
  }

  async function handleAskAi(e, quickPrompt) {
    if (e) e.preventDefault();
    const prompt = (quickPrompt ?? aiInput).trim();
    if (!prompt || aiBusy) return;

    setAiBusy(true);
    setAiInput('');
    setAiMessages((prev) => [...prev, { role: 'user', text: prompt }]);

    try {
      const token = await getFreshAccessToken();
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI Co-Pilot error.');

      setAiMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
      await loadAllData();
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        { role: 'error', text: err.message || 'Could not reach AI Co-Pilot.' },
      ]);
    } finally {
      setAiBusy(false);
    }
  }

  async function handleConfirmDraft(logId, decision) {
    setConfirmBusyId(logId);
    setBanner(null);
    try {
      const token = await getFreshAccessToken();
      const res = await fetch('/api/confirm-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ logId, decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');

      setBanner({ type: decision === 'confirm' ? 'ok' : 'gold', text: data.summary });
      await loadAllData();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setConfirmBusyId(null);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setBanner(null);
    const { data, error } = await supabase
      .from('businesses')
      .update({
        business_name: sForm.business_name.trim(),
        entity_type: sForm.entity_type,
        state: sForm.state.trim().toUpperCase().slice(0, 2) || 'TX',
        tax_reserve_pct: Math.min(45, Math.max(10, Number(sForm.tax_reserve_pct) || 25)),
      })
      .eq('id', business.id)
      .select('*')
      .single();

    if (error) {
      setBanner({ type: 'error', text: error.message });
      return;
    }
    onBusinessChange(data);
    setBanner({ type: 'ok', text: 'Business settings updated.' });
  }

  function handleExportPayments() {
    if (!isPro) {
      setBanner({
        type: 'gold',
        text: 'CSV & PDF tax exports are included in Founder Pro ($15/mo or $144/yr).',
      });
      return;
    }
    downloadCsv(
      `krownpay-1099-payments-${currentYear}.csv`,
      ['Date', 'Contractor', 'Method', 'Amount', 'W-9 Status', 'Notes'],
      payments.map((p) => {
        const c = contractorMap[p.contractor_id];
        return [
          p.payment_date,
          c?.full_name || 'Unknown',
          p.payment_method,
          Number(p.amount).toFixed(2),
          c?.w9_received ? 'Received' : 'Missing',
          p.notes || '',
        ];
      })
    );
  }

  function handleExportDraws() {
    if (!isPro) {
      setBanner({
        type: 'gold',
        text: 'CSV & PDF tax exports are included in Founder Pro ($15/mo or $144/yr).',
      });
      return;
    }
    downloadCsv(
      `krownpay-owner-draws-${currentYear}.csv`,
      ['Date', 'Draw Amount', 'Tax Reserve', 'Notes'],
      draws.map((d) => [
        d.draw_date,
        Number(d.amount).toFixed(2),
        Number(d.tax_reserve_amount).toFixed(2),
        d.notes || '',
      ])
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: DollarSign },
    { id: 'contractors', label: 'Contractors', icon: Users },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'draws', label: 'Owner Draws', icon: Wallet },
    {
      id: 'ai',
      label: 'AI Co-Pilot',
      icon: Sparkles,
      badge: pendingDrafts.length || null,
    },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const previewReserve = Math.round((Number(dForm.amount) || 0) * Number(business.tax_reserve_pct)) / 100;

  return (
    <div className="min-h-screen bg-onyx text-platinum">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-platinum/10 bg-onyx/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/logo.png" alt="KrownPay" className="w-10 h-10 object-contain shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-bold tracking-[0.16em] text-champagne truncate">
                KROWNPAY
              </p>
              <p className="text-[11px] text-platinum-muted truncate">{business.business_name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPro ? (
              <button
                type="button"
                disabled={billingBusy}
                onClick={handlePortal}
                className="text-xs text-champagne hover:bg-champagne/10 px-3 py-1.5 rounded-lg border border-champagne/40 transition cursor-pointer disabled:opacity-60"
              >
                {billingBusy ? 'Opening…' : 'Manage Billing'}
              </button>
            ) : (
              <button
                type="button"
                disabled={billingBusy}
                onClick={() => handleUpgrade('monthly')}
                className="text-xs text-platinum bg-crimson hover:bg-crimson-bright px-3 py-1.5 rounded-lg border border-champagne/30 font-display uppercase tracking-wider transition cursor-pointer disabled:opacity-60"
              >
                {billingBusy ? 'Loading…' : 'Upgrade • $15/mo'}
              </button>
            )}
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-1.5 text-xs text-platinum-muted hover:text-champagne px-3 py-1.5 rounded-lg border border-platinum/15 hover:border-champagne/40 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b border-platinum/10 bg-onyx-card/60 overflow-x-auto no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 py-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-crimson text-platinum border border-champagne/35'
                    : 'text-platinum-muted hover:text-platinum hover:bg-onyx-elevated border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
                {tab.badge ? (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-champagne text-onyx font-bold">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Pending Plan Prompt from Landing Page */}
        {!isPro && pendingInterval && (
          <div className="bg-onyx-card border border-champagne/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div>
              <p className="text-sm text-champagne font-medium">
                Ready to finish upgrading to Founder Pro ({pendingInterval === 'annual' ? '$144/yr — Save 20%' : '$15/mo'})?
              </p>
              <p className="text-xs text-platinum-muted">
                Unlock unlimited 1099 contractors, unlimited AI drafts, and CSV/PDF exports.
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                disabled={billingBusy}
                onClick={() => handleUpgrade(pendingInterval)}
                className="px-4 py-2 rounded-lg bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum cursor-pointer"
              >
                Continue to Checkout
              </button>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem(PENDING_PLAN_KEY);
                  setPendingInterval(null);
                }}
                className="px-3 py-2 rounded-lg border border-platinum/20 text-xs text-platinum-muted hover:text-platinum cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {/* Toast / Banner */}
        {banner && (
          <div
            className={`rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-3 border no-print ${
              banner.type === 'error'
                ? 'bg-crimson/20 border-crimson text-platinum'
                : banner.type === 'gold'
                ? 'bg-champagne/10 border-champagne/40 text-champagne'
                : 'bg-onyx-card border-platinum/25 text-platinum'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-platinum-muted hover:text-platinum cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 text-champagne animate-spin" />
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-platinum tracking-wide">
                      {currentYear} Payroll Snapshot
                    </h1>
                    <p className="text-xs text-platinum-muted">
                      {business.entity_type} • {business.state} • Plan:{' '}
                      <span className={isPro ? 'text-champagne font-semibold' : ''}>
                        {isPro ? 'Founder Pro' : `Free Starter (${activeContractors.length}/2 active)`}
                      </span>
                    </p>
                  </div>
                  <div className="flex gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ai')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-crimson hover:bg-crimson-bright border border-champagne/35 text-xs font-display uppercase tracking-wider text-platinum cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Ask Co-Pilot
                    </button>
                    <button
                      type="button"
                      onClick={() => (isPro ? window.print() : setBanner({ type: 'gold', text: 'Printable PDF summaries are part of Founder Pro.' }))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-onyx-card border border-platinum/20 text-xs text-platinum hover:border-champagne/40 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Summary
                    </button>
                  </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="print-card bg-onyx-card border border-platinum/15 rounded-2xl p-5">
                    <p className="text-[11px] uppercase tracking-widest text-platinum-muted">
                      1099 Paid ({currentYear})
                    </p>
                    <p className="font-display text-2xl font-bold text-platinum mt-2">
                      {money(totalPaidYtd)}
                    </p>
                    <p className="text-[11px] text-platinum-muted mt-1">
                      {activeContractors.length} active contractor{activeContractors.length === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="print-card bg-onyx-card border border-platinum/15 rounded-2xl p-5">
                    <p className="text-[11px] uppercase tracking-widest text-platinum-muted">
                      Owner Draws ({currentYear})
                    </p>
                    <p className="font-display text-2xl font-bold text-platinum mt-2">
                      {money(totalDrawsYtd)}
                    </p>
                    <p className="text-[11px] text-platinum-muted mt-1">
                      {draws.length} draw{draws.length === 1 ? '' : 's'} logged
                    </p>
                  </div>

                  <div className="print-card bg-onyx-card border border-champagne/35 rounded-2xl p-5">
                    <p className="text-[11px] uppercase tracking-widest text-champagne">
                      Recommended Tax Reserve
                    </p>
                    <p className="font-display text-2xl font-bold text-champagne mt-2">
                      {money(totalTaxReserveYtd)}
                    </p>
                    <p className="text-[11px] text-platinum-muted mt-1">
                      Default rate: {business.tax_reserve_pct}%
                    </p>
                  </div>

                  <div className="print-card bg-onyx-card border border-platinum/15 rounded-2xl p-5">
                    <p className="text-[11px] uppercase tracking-widest text-platinum-muted">
                      Missing W-9s
                    </p>
                    <p
                      className={`font-display text-2xl font-bold mt-2 ${
                        missingW9Count > 0 ? 'text-champagne' : 'text-platinum'
                      }`}
                    >
                      {missingW9Count}
                    </p>
                    <p className="text-[11px] text-platinum-muted mt-1">
                      {thresholdAlerts.length} at/over $600 radar
                    </p>
                  </div>
                </div>

                {/* W-9 Warning Banner */}
                {missingW9Count > 0 && (
                  <div className="bg-crimson/15 border border-crimson/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-sm text-platinum">
                      <AlertTriangle className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium">
                          {missingW9Count} active contractor{missingW9Count === 1 ? ' is' : 's are'} missing a signed W-9.
                        </p>
                        <p className="text-xs text-platinum-muted">
                          Collect W-9 forms before payouts cross the $600 state or $2,000 federal 1099-NEC threshold.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('contractors')}
                      className="text-xs text-champagne hover:underline shrink-0 cursor-pointer no-print"
                    >
                      Review Roster →
                    </button>
                  </div>
                )}

                {/* Pending Drafts Preview */}
                {pendingDrafts.length > 0 && (
                  <div className="space-y-3 no-print">
                    <h2 className="font-display text-sm uppercase tracking-widest text-champagne">
                      Pending AI Drafts ({pendingDrafts.length})
                    </h2>
                    {pendingDrafts.map((draft) => (
                      <DraftActionCard
                        key={draft.id}
                        draft={draft}
                        busy={confirmBusyId === draft.id}
                        onDecision={handleConfirmDraft}
                      />
                    ))}
                  </div>
                )}

                {/* 1099 Threshold Radar */}
                <div className="print-card bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4">
                  <h2 className="font-serif text-lg text-platinum">
                    {currentYear} 1099 Threshold Radar
                  </h2>
                  {activeContractors.length === 0 ? (
                    <p className="text-sm text-platinum-muted">
                      No active contractors yet. Add your first helper in the Contractors tab or ask the AI Co-Pilot.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {activeContractors.map((c) => {
                        const ytd = ytdByContractor[c.id] || 0;
                        const pct = Math.min(100, Math.round((ytd / FEDERAL_THRESHOLD) * 100));
                        const overFederal = ytd >= FEDERAL_THRESHOLD;
                        const overState = ytd >= STATE_THRESHOLD;
                        return (
                          <div key={c.id} className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-platinum">{c.full_name}</span>
                                {!c.w9_received && (
                                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-crimson/25 border border-crimson text-champagne">
                                    W-9 Missing
                                  </span>
                                )}
                                {overFederal ? (
                                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-champagne/20 border border-champagne/40 text-champagne">
                                    $2,000+ Federal
                                  </span>
                                ) : overState ? (
                                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-onyx-elevated border border-champagne/30 text-champagne">
                                    $600+ State Radar
                                  </span>
                                ) : null}
                              </div>
                              <span className="text-xs text-platinum-muted">
                                {money(ytd)} / {money(FEDERAL_THRESHOLD)}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-onyx border border-platinum/10 overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  overFederal ? 'bg-champagne' : 'bg-crimson'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* CONTRACTORS */}
            {activeTab === 'contractors' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleAddContractor}
                  className="lg:col-span-4 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4 h-fit"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg text-platinum">Add 1099 Contractor</h2>
                    {!isPro && (
                      <span className="text-[10px] uppercase tracking-widest text-champagne">
                        {activeContractors.length}/2 Free
                      </span>
                    )}
                  </div>

                  <input
                    required
                    placeholder="Full name"
                    value={cForm.full_name}
                    onChange={(e) => setCForm({ ...cForm, full_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />
                  <input
                    placeholder="Role (e.g., Designer, Editor)"
                    value={cForm.role_title}
                    onChange={(e) => setCForm({ ...cForm, role_title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={cForm.email}
                    onChange={(e) => setCForm({ ...cForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />
                  <select
                    value={cForm.payment_method}
                    onChange={(e) => setCForm({ ...cForm, payment_method: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>

                  <label className="flex items-center gap-2 text-xs text-platinum cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cForm.w9_received}
                      onChange={(e) => setCForm({ ...cForm, w9_received: e.target.checked })}
                      className="accent-crimson"
                    />
                    Signed W-9 already received
                  </label>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Contractor
                  </button>
                </form>

                <div className="lg:col-span-8 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4">
                  <h2 className="font-serif text-lg text-platinum">Contractor Roster</h2>
                  {contractors.length === 0 ? (
                    <p className="text-sm text-platinum-muted">No contractors added yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {contractors.map((c) => {
                        const ytd = ytdByContractor[c.id] || 0;
                        return (
                          <div
                            key={c.id}
                            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              c.status === 'archived'
                                ? 'bg-onyx/40 border-platinum/10 opacity-65'
                                : 'bg-onyx border-platinum/15'
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-platinum">{c.full_name}</span>
                                {c.role_title && (
                                  <span className="text-xs text-platinum-muted">{c.role_title}</span>
                                )}
                                {c.status === 'archived' && (
                                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-platinum/20 text-platinum-muted">
                                    Archived
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-platinum-muted">
                                {c.payment_method}
                                {c.email ? ` • ${c.email}` : ''} • {currentYear} YTD:{' '}
                                <span className="text-champagne font-medium">{money(ytd)}</span>
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleW9(c)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border transition cursor-pointer ${
                                  c.w9_received
                                    ? 'border-champagne/40 bg-champagne/10 text-champagne'
                                    : 'border-crimson bg-crimson/20 text-platinum'
                                }`}
                              >
                                {c.w9_received ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                )}
                                {c.w9_received ? 'W-9 Received' : 'W-9 Missing'}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleArchive(c)}
                                title={c.status === 'active' ? 'Archive' : 'Restore'}
                                className="p-1.5 rounded-lg border border-platinum/15 text-platinum-muted hover:text-champagne cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteContractor(c)}
                                title="Delete"
                                className="p-1.5 rounded-lg border border-platinum/15 text-platinum-muted hover:text-crimson-bright cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PAYMENTS */}
            {activeTab === 'payments' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleAddPayment}
                  className="lg:col-span-4 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4 h-fit"
                >
                  <h2 className="font-serif text-lg text-platinum">Log 1099 Payment</h2>

                  <select
                    required
                    value={pForm.contractor_id}
                    onChange={(e) => {
                      const id = e.target.value;
                      const found = contractorMap[id];
                      setPForm((prev) => ({
                        ...prev,
                        contractor_id: id,
                        payment_method: found?.payment_method || prev.payment_method,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  >
                    <option value="">Select contractor…</option>
                    {activeContractors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="Amount ($)"
                    value={pForm.amount}
                    onChange={(e) => setPForm({ ...pForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <input
                    type="date"
                    required
                    value={pForm.payment_date}
                    onChange={(e) => setPForm({ ...pForm, payment_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <select
                    value={pForm.payment_method}
                    onChange={(e) => setPForm({ ...pForm, payment_method: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>

                  <input
                    placeholder="Memo / invoice # (optional)"
                    value={pForm.notes}
                    onChange={(e) => setPForm({ ...pForm, notes: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold cursor-pointer"
                  >
                    Save Payment
                  </button>
                </form>

                <div className="lg:col-span-8 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-lg text-platinum">Payment Ledger</h2>
                    <button
                      type="button"
                      onClick={handleExportPayments}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-champagne/40 text-champagne hover:bg-champagne/10 cursor-pointer no-print"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>

                  {payments.length === 0 ? (
                    <p className="text-sm text-platinum-muted">No contractor payments logged yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-[11px] uppercase tracking-widest text-platinum-muted border-b border-platinum/10">
                          <tr>
                            <th className="py-2 pr-3">Date</th>
                            <th className="py-2 pr-3">Contractor</th>
                            <th className="py-2 pr-3">Method</th>
                            <th className="py-2 pr-3 text-right">Amount</th>
                            <th className="py-2 no-print" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-platinum/10">
                          {payments.map((p) => (
                            <tr key={p.id}>
                              <td className="py-3 pr-3 whitespace-nowrap text-platinum-muted">
                                {p.payment_date}
                              </td>
                              <td className="py-3 pr-3">
                                <p className="text-platinum font-medium">
                                  {contractorMap[p.contractor_id]?.full_name || 'Contractor'}
                                </p>
                                {p.notes && (
                                  <p className="text-xs text-platinum-muted">{p.notes}</p>
                                )}
                              </td>
                              <td className="py-3 pr-3 text-platinum-muted">{p.payment_method}</td>
                              <td className="py-3 pr-3 text-right font-display text-champagne">
                                {money(p.amount)}
                              </td>
                              <td className="py-3 text-right no-print">
                                <button
                                  type="button"
                                  onClick={() => handleDeletePayment(p.id)}
                                  className="text-platinum-muted hover:text-crimson-bright cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* OWNER DRAWS */}
            {activeTab === 'draws' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleAddDraw}
                  className="lg:col-span-4 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4 h-fit"
                >
                  <h2 className="font-serif text-lg text-platinum">Log Owner’s Draw</h2>

                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="Draw amount ($)"
                    value={dForm.amount}
                    onChange={(e) => setDForm({ ...dForm, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <div className="rounded-xl bg-onyx border border-champagne/30 px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-platinum-muted">
                      Suggested Tax Reserve ({business.tax_reserve_pct}%)
                    </span>
                    <span className="font-display font-bold text-champagne">
                      {money(previewReserve)}
                    </span>
                  </div>

                  <input
                    type="date"
                    required
                    value={dForm.draw_date}
                    onChange={(e) => setDForm({ ...dForm, draw_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <input
                    placeholder="Notes (optional)"
                    value={dForm.notes}
                    onChange={(e) => setDForm({ ...dForm, notes: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                  />

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold cursor-pointer"
                  >
                    Save Owner Draw
                  </button>
                </form>

                <div className="lg:col-span-8 bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-lg text-platinum">Draw & Tax Reserve History</h2>
                    <button
                      type="button"
                      onClick={handleExportDraws}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-champagne/40 text-champagne hover:bg-champagne/10 cursor-pointer no-print"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>

                  {draws.length === 0 ? (
                    <p className="text-sm text-platinum-muted">No owner draws logged yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-[11px] uppercase tracking-widest text-platinum-muted border-b border-platinum/10">
                          <tr>
                            <th className="py-2 pr-3">Date</th>
                            <th className="py-2 pr-3">Notes</th>
                            <th className="py-2 pr-3 text-right">Draw</th>
                            <th className="py-2 pr-3 text-right">Tax Set-Aside</th>
                            <th className="py-2 no-print" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-platinum/10">
                          {draws.map((d) => (
                            <tr key={d.id}>
                              <td className="py-3 pr-3 whitespace-nowrap text-platinum-muted">
                                {d.draw_date}
                              </td>
                              <td className="py-3 pr-3 text-platinum-muted">{d.notes || '—'}</td>
                              <td className="py-3 pr-3 text-right text-platinum font-medium">
                                {money(d.amount)}
                              </td>
                              <td className="py-3 pr-3 text-right font-display text-champagne">
                                {money(d.tax_reserve_amount)}
                              </td>
                              <td className="py-3 text-right no-print">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDraw(d.id)}
                                  className="text-platinum-muted hover:text-crimson-bright cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* AI CO-PILOT */}
            {activeTab === 'ai' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-onyx-card border border-champagne/30 rounded-2xl p-6 flex flex-col gap-4 min-h-[420px]">
                  <div className="flex items-center justify-between gap-2 border-b border-platinum/10 pb-3">
                    <div>
                      <h2 className="font-display text-lg text-champagne flex items-center gap-2">
                        <Sparkles className="w-4 h-4" /> AI Payroll Co-Pilot
                      </h2>
                      <p className="text-[11px] text-platinum-muted">
                        Strictly in Draft Mode — nothing saves until you tap Confirm & Save.
                      </p>
                    </div>
                  </div>

                  {/* Quick Prompt Chips */}
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Log a $400 owner draw',
                      'Add contractor Maya Chen as Designer via Zelle',
                      'Mark Maya Chen W-9 received',
                      'When do I need to send a 1099-NEC?',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleAskAi(null, chip)}
                        disabled={aiBusy}
                        className="text-[11px] px-3 py-1.5 rounded-full bg-onyx border border-platinum/15 hover:border-champagne/40 text-platinum-muted hover:text-champagne transition cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto max-h-80 pr-1">
                    {aiMessages.length === 0 ? (
                      <p className="text-sm text-platinum-muted pt-4">
                        Tell me who you paid, an owner’s draw you took, or ask a 1099 question.
                      </p>
                    ) : (
                      aiMessages.map((msg, i) => (
                        <div
                          key={i}
                          className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                            msg.role === 'user'
                              ? 'bg-crimson/25 border border-crimson/50 text-platinum ml-8'
                              : msg.role === 'error'
                              ? 'bg-crimson/20 border border-crimson text-platinum'
                              : 'bg-onyx border border-platinum/15 text-platinum mr-8'
                          }`}
                        >
                          {msg.text}
                        </div>
                      ))
                    )}
                    {aiBusy && (
                      <div className="inline-flex items-center gap-2 text-xs text-champagne">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Drafting…
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleAskAi} className="flex gap-2 pt-2 border-t border-platinum/10">
                    <input
                      value={aiInput}
                      onChange={(e) => setAiInput(e.target.value)}
                      placeholder="e.g., Log a $400 owner draw today"
                      className="flex-1 px-4 py-2.5 rounded-xl bg-onyx border border-platinum/20 focus:border-champagne/60 text-sm text-platinum outline-none"
                    />
                    <button
                      type="submit"
                      disabled={aiBusy || !aiInput.trim()}
                      className="px-4 py-2.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <h3 className="font-display text-sm uppercase tracking-widest text-champagne">
                    Draft Mode Queue & Audit Log
                  </h3>
                  {aiLogs.length === 0 ? (
                    <div className="bg-onyx-card border border-platinum/15 rounded-2xl p-6 text-sm text-platinum-muted">
                      Draft cards will appear here for one-tap approval.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {aiLogs.map((log) =>
                        log.status === 'draft' ? (
                          <DraftActionCard
                            key={log.id}
                            draft={log}
                            busy={confirmBusyId === log.id}
                            onDecision={handleConfirmDraft}
                          />
                        ) : (
                          <div
                            key={log.id}
                            className="bg-onyx-card border border-platinum/10 rounded-xl p-4 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="text-platinum font-medium">
                                {formatActionLabel(log.action_type)}
                              </p>
                              <p className="text-platinum-muted truncate max-w-[220px]">
                                “{log.user_prompt}”
                              </p>
                            </div>
                            <span
                              className={`uppercase tracking-wider text-[10px] px-2 py-0.5 rounded-full border ${
                                log.status === 'confirmed'
                                  ? 'border-champagne/40 text-champagne'
                                  : 'border-platinum/20 text-platinum-muted'
                              }`}
                            >
                              {log.status}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SETTINGS */}
            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-serif text-lg text-platinum">Business Profile</h2>

                  <div className="space-y-1">
                    <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
                      Business Name
                    </label>
                    <input
                      required
                      value={sForm.business_name}
                      onChange={(e) => setSForm({ ...sForm, business_name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
                        Entity Type
                      </label>
                      <select
                        value={sForm.entity_type}
                        onChange={(e) => setSForm({ ...sForm, entity_type: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum outline-none focus:border-champagne/60"
                      >
                        {ENTITY_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] uppercase tracking-widest text-platinum-muted">
                        State
                      </label>
                      <input
                        maxLength={2}
                        value={sForm.state}
                        onChange={(e) => setSForm({ ...sForm, state: e.target.value.toUpperCase() })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-onyx border border-platinum/20 text-sm text-platinum uppercase outline-none focus:border-champagne/60"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="uppercase tracking-widest text-platinum-muted">
                        Tax Reserve Rate
                      </span>
                      <span className="font-display font-bold text-champagne">
                        {sForm.tax_reserve_pct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={45}
                      value={sForm.tax_reserve_pct}
                      onChange={(e) =>
                        setSForm({ ...sForm, tax_reserve_pct: Number(e.target.value) })
                      }
                      className="w-full accent-crimson cursor-pointer"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold cursor-pointer"
                  >
                    Save Changes
                  </button>
                </form>

                <div className="bg-onyx-card border border-champagne/35 rounded-2xl p-6 space-y-4 h-fit">
                  <h2 className="font-serif text-lg text-platinum">Subscription & Billing</h2>
                  <div className="rounded-xl bg-onyx border border-platinum/10 p-4 space-y-1">
                    <p className="text-xs uppercase tracking-widest text-platinum-muted">Current Plan</p>
                    <p className="font-display text-xl font-bold text-champagne">
                      {isPro ? 'Founder Pro' : 'Free Starter'}
                    </p>
                    <p className="text-xs text-platinum-muted">
                      Status: {business.subscription_status}
                      {business.cancel_at_period_end ? ' (cancels at period end)' : ''}
                    </p>
                  </div>

                  {isPro ? (
                    <button
                      type="button"
                      disabled={billingBusy}
                      onClick={handlePortal}
                      className="w-full py-3 rounded-xl bg-onyx hover:bg-onyx-elevated border border-champagne/40 text-xs font-display uppercase tracking-widest text-champagne font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Open Stripe Customer Portal
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={billingBusy}
                        onClick={() => handleUpgrade('monthly')}
                        className="w-full py-3 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Upgrade Monthly — $15/mo
                      </button>
                      <button
                        type="button"
                        disabled={billingBusy}
                        onClick={() => handleUpgrade('annual')}
                        className="w-full py-3 rounded-xl bg-onyx hover:bg-onyx-elevated border border-champagne/40 text-xs font-display uppercase tracking-widest text-champagne font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Upgrade Annual — $144/yr (Save 20%)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function DraftActionCard({ draft, busy, onDecision }) {
  const p = draft.draft_payload || {};
  return (
    <div className="bg-onyx-card border border-champagne/45 rounded-xl p-4 space-y-3 shadow-lg shadow-crimson/10">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-champagne">
          <Sparkles className="w-3.5 h-3.5" />
          {formatActionLabel(draft.action_type)}
        </span>
        <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-crimson/25 border border-champagne/30 text-champagne">
          Awaiting Approval
        </span>
      </div>

      <div className="text-xs text-platinum space-y-1 bg-onyx border border-platinum/10 rounded-lg p-3">
        {draft.action_type === 'add_contractor' && (
          <>
            <p><span className="text-platinum-muted">Name:</span> {p.full_name}</p>
            {p.role_title && <p><span className="text-platinum-muted">Role:</span> {p.role_title}</p>}
            <p><span className="text-platinum-muted">Method:</span> {p.payment_method || 'ACH'}</p>
            <p><span className="text-platinum-muted">W-9:</span> {p.w9_received ? 'Received' : 'Missing'}</p>
          </>
        )}
        {draft.action_type === 'log_contractor_payment' && (
          <>
            <p><span className="text-platinum-muted">Contractor:</span> {p.contractor_name}</p>
            <p><span className="text-platinum-muted">Amount:</span> {money(p.amount)}</p>
            <p><span className="text-platinum-muted">Date:</span> {p.payment_date}</p>
            <p><span className="text-platinum-muted">Method:</span> {p.payment_method}</p>
            {p.notes && <p><span className="text-platinum-muted">Notes:</span> {p.notes}</p>}
          </>
        )}
        {draft.action_type === 'log_owner_draw' && (
          <>
            <p><span className="text-platinum-muted">Draw Amount:</span> {money(p.amount)}</p>
            <p>
              <span className="text-platinum-muted">Tax Reserve ({p.tax_reserve_pct}%):</span>{' '}
              <span className="text-champagne font-semibold">{money(p.tax_reserve_amount)}</span>
            </p>
            <p><span className="text-platinum-muted">Date:</span> {p.draw_date}</p>
            {p.notes && <p><span className="text-platinum-muted">Notes:</span> {p.notes}</p>}
          </>
        )}
        {draft.action_type === 'mark_w9_received' && (
          <>
            <p><span className="text-platinum-muted">Contractor:</span> {p.contractor_name}</p>
            <p>
              <span className="text-platinum-muted">New Status:</span>{' '}
              {p.w9_received ? 'W-9 Received' : 'W-9 Missing'}
            </p>
          </>
        )}
      </div>

      {p.warning && (
        <p className="text-[11px] text-champagne bg-crimson/20 border border-crimson/50 rounded-lg px-3 py-2">
          {p.warning}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onDecision(draft.id, 'confirm')}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-crimson hover:bg-crimson-bright border border-champagne/40 text-xs font-display uppercase tracking-widest text-platinum font-semibold cursor-pointer disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Confirm & Save
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onDecision(draft.id, 'cancel')}
          className="px-3.5 py-2 rounded-lg border border-platinum/20 text-xs text-platinum-muted hover:text-platinum cursor-pointer disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
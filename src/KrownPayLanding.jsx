import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  FileSpreadsheet,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Users,
    title: '1099 Contractor Roster',
    body: 'Track every freelancer, assistant, and vendor in one dark-luxury ledger with W-9 collection status at a glance.',
  },
  {
    icon: AlertTriangle,
    title: 'Threshold & W-9 Radar',
    body: 'Automatic heads-up alerts as annual payouts approach the $600 state/legacy mark or the $2,000 federal 1099-NEC threshold.',
  },
  {
    icon: Calculator,
    title: 'Owner’s Draw Tax Math',
    body: 'Log what you pay yourself and instantly see how much to set aside for taxes at your custom rate (10%–45%).',
  },
  {
    icon: Sparkles,
    title: 'AI Co-Pilot in Draft Mode',
    body: 'Type plain English like "Log a $400 owner draw" and approve the preview card before anything touches your books.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by Design',
    body: 'Row-Level Security keeps your business records strictly isolated to your account—never shared across founders.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Tax-Ready Exports',
    body: 'Download clean CSV ledgers or print crisp summaries whenever your accountant or tax season calls.',
  },
];

const FAQS = [
  {
    q: 'Does KrownPay actually move money out of my bank account?',
    a: 'Not yet—right now KrownPay is your tracking, math, and AI organization command center. You pay contractors via ACH, Zelle, Venmo, Cash App, or check as usual, and KrownPay keeps every dollar, W-9, and tax set-aside organized.',
  },
  {
    q: 'What does "Draft Mode" mean for the AI Co-Pilot?',
    a: 'The AI Co-Pilot never writes directly to your real books on its own. Every request creates a preview card first—nothing is saved until you review the numbers and tap Confirm & Save.',
  },
  {
    q: 'Why do I see both $600 and $2,000 thresholds?',
    a: 'Threshold rules vary by tax year and state. KrownPay gives you an early heads-up at $600 (a common state threshold) and flags the $2,000 federal 1099-NEC threshold so you are rarely caught off guard—always confirm exact filing rules with a tax pro.',
  },
  {
    q: 'How is the owner’s draw tax reserve calculated?',
    a: 'Each draw multiplies your gross amount by the reserve percentage you choose during setup (for example, 25% of a $400 draw = $100 suggested set-aside). Adjust it anytime in Settings as your tax bracket changes.',
  },
  {
    q: 'Can I cancel or switch Founder Pro plans anytime?',
    a: 'Yes. Founder Pro is billed via Stripe with a built-in Customer Portal—switch plans, update cards, view invoices, or cancel directly from your dashboard header.',
  },
];

export default function KrownPayLanding({ onGetStarted, onSignIn, onSelectPlan }) {
  const [billingInterval, setBillingInterval] = useState('monthly');
  const [openFaq, setOpenFaq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-onyx text-platinum overflow-x-hidden">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-platinum/10 bg-onyx/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <img src="/logo.png" alt="KrownPay" className="w-10 h-10 object-contain" />
            <span className="font-display text-lg font-bold tracking-[0.18em] text-champagne">
              KROWNPAY
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-xs uppercase tracking-widest text-platinum-muted">
            <a href="#features" className="hover:text-champagne transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-champagne transition">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-champagne transition">
              Pricing
            </a>
            <a href="#faq" className="hover:text-champagne transition">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs uppercase tracking-widest text-platinum-muted hover:text-champagne transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum font-display text-xs uppercase tracking-widest font-semibold transition cursor-pointer"
            >
              Start Free
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-platinum/15 text-platinum cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-platinum/10 bg-onyx-card px-4 py-4 space-y-3">
            <div className="flex flex-col gap-3 text-xs uppercase tracking-widest text-platinum-muted">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Pricing</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                className="flex-1 py-2.5 rounded-xl border border-platinum/20 text-xs uppercase tracking-widest text-platinum cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="flex-1 py-2.5 rounded-xl bg-crimson border border-champagne/40 font-display text-xs uppercase tracking-widest text-platinum font-semibold cursor-pointer"
              >
                Start Free
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
        <div className="pointer-events-none absolute -top-12 right-0 w-96 h-96 rounded-full bg-crimson/15 blur-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-onyx-card border border-champagne/30 text-[11px] uppercase tracking-widest text-champagne">
              <Sparkles className="w-3.5 h-3.5" />
              1099 & Owner Pay Co-Pilot
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.12] text-platinum tracking-wide">
              Real-World Payroll for{' '}
              <span className="text-champagne">Brand-New Bosses.</span>
            </h1>

            <p className="font-serif italic text-lg sm:text-xl text-platinum/90 max-w-xl">
              Real-world payroll—built for solo founders who run the show.
            </p>

            <p className="text-sm sm:text-base text-platinum-muted max-w-xl leading-relaxed">
              Track 1099 contractors, spot missing W-9s before tax season, log owner’s draws with automatic reserve math, and let your AI Co-Pilot draft entries for your approval.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum font-display text-xs uppercase tracking-widest font-semibold transition cursor-pointer shadow-lg shadow-crimson/25"
              >
                Start Free <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#pricing"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-onyx-card hover:bg-onyx-elevated border border-platinum/20 text-platinum font-display text-xs uppercase tracking-widest font-semibold transition"
              >
                View Pricing
              </a>
            </div>
          </div>

          {/* Interactive-Look Preview Card */}
          <div className="lg:col-span-5">
            <div className="bg-onyx-card border border-champagne/30 rounded-2xl p-6 space-y-4 shadow-2xl shadow-crimson/15">
              <div className="flex items-center justify-between border-b border-platinum/10 pb-3">
                <div className="flex items-center gap-2">
                  <img src="/logo.png" alt="" className="w-7 h-7 object-contain" />
                  <span className="font-display text-xs tracking-widest text-champagne">
                    FOUNDER DASHBOARD
                  </span>
                </div>
                <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-crimson/25 border border-champagne/30 text-champagne">
                  Draft Mode
                </span>
              </div>

              <div className="rounded-xl bg-onyx border border-champagne/35 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-champagne font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Co-Pilot Draft Ready
                </div>
                <p className="text-sm text-platinum">
                  Log <span className="font-semibold text-champagne">$400.00</span> owner’s draw
                  with <span className="font-semibold">$100.00</span> tax reserve (25%).
                </p>
                <div className="flex gap-2 pt-1">
                  <span className="flex-1 text-center py-2 rounded-lg bg-crimson text-[11px] font-display uppercase tracking-widest text-platinum border border-champagne/30">
                    Confirm & Save
                  </span>
                  <span className="px-3 py-2 rounded-lg border border-platinum/20 text-[11px] text-platinum-muted">
                    Cancel
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-onyx border border-platinum/10 p-3.5">
                  <p className="text-[10px] uppercase tracking-widest text-platinum-muted">
                    Tax Reserve
                  </p>
                  <p className="font-display text-xl font-bold text-champagne mt-1">$1,250</p>
                </div>
                <div className="rounded-xl bg-onyx border border-platinum/10 p-3.5">
                  <p className="text-[10px] uppercase tracking-widest text-platinum-muted">
                    1099 Radar
                  </p>
                  <p className="font-display text-xl font-bold text-platinum mt-1">$1,550</p>
                  <p className="text-[10px] text-champagne mt-0.5">Near $2,000 federal</p>
                </div>
              </div>

              <div className="rounded-xl bg-crimson/15 border border-crimson/50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-platinum">
                <AlertTriangle className="w-4 h-4 text-champagne shrink-0" />
                1 active contractor still missing a signed W-9.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-20 border-t border-platinum/10"
      >
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-widest text-champagne mb-2">Built for Real Life</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-platinum">
            Everything You Actually Need. Zero Bloat.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-onyx-card border border-platinum/10 hover:border-champagne/35 rounded-2xl p-6 transition space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-crimson/20 border border-champagne/30 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-champagne" />
                </div>
                <h3 className="font-serif text-lg text-platinum">{item.title}</h3>
                <p className="text-sm text-platinum-muted leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-20 border-t border-platinum/10"
      >
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs uppercase tracking-widest text-champagne mb-2">3 Simple Steps</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-platinum">
            From Messy Cash App Notes to Clean Books.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01',
              title: 'Set Up Your Business',
              desc: 'Enter your LLC or solo name, state, and tax set-aside percentage in under a minute.',
            },
            {
              step: '02',
              title: 'Log or Draft With AI',
              desc: 'Add contractor payments and owner draws manually—or tell the AI Co-Pilot in plain English and confirm the draft.',
            },
            {
              step: '03',
              title: 'Stay Tax-Season Ready',
              desc: 'Watch W-9 warnings, 1099 thresholds, and your running tax reserve automatically update year-round.',
            },
          ].map((s) => (
            <div
              key={s.step}
              className="bg-onyx-card border border-platinum/15 rounded-2xl p-6 space-y-3"
            >
              <span className="font-display text-2xl font-bold text-champagne">{s.step}</span>
              <h3 className="font-serif text-xl text-platinum">{s.title}</h3>
              <p className="text-sm text-platinum-muted leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section
        id="pricing"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-20 border-t border-platinum/10"
      >
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs uppercase tracking-widest text-champagne mb-2">
            Simple Founder Pricing
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-platinum">
            Start Free. Upgrade When Your Roster Grows.
          </h2>
          <p className="mt-3 text-sm text-platinum-muted">
            Transparent software pricing—a fraction of traditional payroll suites.
          </p>

          <div className="inline-flex items-center gap-1 p-1 mt-6 rounded-xl bg-onyx-card border border-platinum/15">
            <button
              type="button"
              onClick={() => setBillingInterval('monthly')}
              className={`px-4 py-2 rounded-lg text-xs uppercase tracking-widest font-medium transition cursor-pointer ${
                billingInterval === 'monthly'
                  ? 'bg-crimson text-platinum border border-champagne/30'
                  : 'text-platinum-muted hover:text-platinum'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingInterval('annual')}
              className={`px-4 py-2 rounded-lg text-xs uppercase tracking-widest font-medium transition cursor-pointer ${
                billingInterval === 'annual'
                  ? 'bg-crimson text-platinum border border-champagne/30'
                  : 'text-platinum-muted hover:text-platinum'
              }`}
            >
              Annual <span className="text-champagne ml-1">Save 20%</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {/* Free Starter */}
          <div className="bg-onyx-card border border-platinum/15 rounded-2xl p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-platinum tracking-wide">
                  Free Starter
                </h3>
                <span className="text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-onyx-elevated border border-platinum/15 text-platinum-muted">
                  Solo Launch
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold text-platinum">$0</span>
                <span className="text-xs text-platinum-muted">/ month</span>
              </div>
              <p className="text-xs text-platinum-muted">
                Everything a brand-new founder needs to track their first helpers and owner pay.
              </p>

              <ul className="space-y-3 pt-2 text-sm text-platinum">
                {[
                  'Up to 2 active 1099 contractors',
                  'Unlimited owner’s draw logs',
                  'Automatic tax set-aside calculator (10%–45%)',
                  '15 monthly AI Co-Pilot Draft Mode actions',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onGetStarted}
              className="w-full py-3 rounded-xl bg-onyx hover:bg-onyx-elevated border border-platinum/20 text-platinum font-display text-xs uppercase tracking-widest font-semibold transition cursor-pointer"
            >
              Start Free
            </button>
          </div>

          {/* Founder Pro */}
          <div className="relative bg-onyx-card border border-champagne/50 rounded-2xl p-8 flex flex-col justify-between space-y-6 shadow-2xl shadow-crimson/15 bg-[radial-gradient(ellipse_at_top_right,_rgba(139,0,31,0.18),_transparent_60%)]">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-champagne tracking-wide">
                  Founder Pro
                </h3>
                <span className="text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-champagne/15 border border-champagne/40 text-champagne font-semibold">
                  Most Popular
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-bold text-platinum">
                  {billingInterval === 'annual' ? '$12' : '$15'}
                </span>
                <span className="text-xs text-platinum-muted">/ month</span>
                {billingInterval === 'annual' && (
                  <span className="text-[11px] text-champagne ml-1">($144 billed yearly)</span>
                )}
              </div>
              <p className="text-xs text-platinum-muted">
                Built for growing LLCs and solo founders managing multiple contractors year-round.
              </p>

              <ul className="space-y-3 pt-2 text-sm text-platinum">
                {[
                  'Unlimited 1099 contractors & payout logs',
                  'Live $2,000 federal / $600 state threshold radar',
                  'Unlimited AI Payroll Co-Pilot in Draft Mode',
                  'Automated quarterly tax reserve tracking',
                  'Tax-ready CSV & printable PDF ledger exports',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => (onSelectPlan ? onSelectPlan(billingInterval) : onGetStarted?.())}
              className="w-full py-3 rounded-xl bg-crimson hover:bg-crimson-bright border border-champagne/40 text-platinum font-display text-xs uppercase tracking-widest font-semibold transition cursor-pointer"
            >
              Upgrade to Founder Pro
            </button>
          </div>
        </div>

        {/* Roadmap Add-Ons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-4xl mx-auto mt-6">
          <div className="bg-onyx-card/60 border border-platinum/10 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-serif text-base text-platinum">Year-End 1099-NEC E-Filing</p>
              <p className="text-xs text-platinum-muted mt-0.5">
                IRS e-filing + optional mail & TIN matching per form
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-display text-sm font-bold text-champagne">$5–$7 / form</p>
              <p className="text-[10px] uppercase tracking-widest text-platinum-muted">Coming Soon</p>
            </div>
          </div>

          <div className="bg-onyx-card/60 border border-platinum/10 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-serif text-base text-platinum">Full-Service W-2 Payroll</p>
              <p className="text-xs text-platinum-muted mt-0.5">
                Direct deposit + automated tax filing via licensed partner
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-display text-sm font-bold text-champagne">$39–$49/mo + $6</p>
              <p className="text-[10px] uppercase tracking-widest text-platinum-muted">Coming Soon</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-20 border-t border-platinum/10">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-widest text-champagne mb-2">Questions</p>
          <h2 className="font-display text-3xl font-bold text-platinum">FAQ</h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="bg-onyx-card border border-platinum/15 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="font-serif text-base text-platinum">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-champagne shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm text-platinum-muted leading-relaxed">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-platinum/10 bg-onyx-card/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="KrownPay" className="w-8 h-8 object-contain" />
            <div>
              <p className="font-display text-sm font-bold tracking-[0.18em] text-champagne">
                KROWNPAY
              </p>
              <p className="text-[11px] text-platinum-muted">
                Real-world payroll—built for solo founders who run the show.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center sm:items-end gap-2.5">
            <nav aria-label="Legal and support links" className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2 text-xs">
              <a href="/terms.html" className="text-platinum-muted hover:text-champagne transition-colors">Terms of Service</a>
              <a href="/privacy.html" className="text-platinum-muted hover:text-champagne transition-colors">Privacy Policy</a>
              <a href="/refunds.html" className="text-platinum-muted hover:text-champagne transition-colors">Refund Policy</a>
              <a href="mailto:crown@kottonique.beauty" className="text-champagne hover:underline transition-colors">Support</a>
            </nav>
            <p className="text-[11px] text-platinum-muted max-w-md sm:text-right">
              © 2026 KrownPay. Organizational tracking software only—not legal, CPA, or tax-filing advice.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
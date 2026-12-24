import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Info,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { SafeoraLogo } from '../components/SafeoraLogo';
import { api } from '../lib/api';
import type { UserProfile } from '../shared/types';

interface MembershipPageProps {
  user: UserProfile;
  standalone?: boolean;
  onActivated: (updatedUser: UserProfile) => void;
  onContinueDashboard: () => void;
  onOpenFreeSos: () => void;
}

const FREE_FEATURES = [
  'Free account registration',
  'Basic Safety Dashboard',
  'Live Safety Map',
  'Emergency SOS',
  'Emergency Incident Reporting',
  'Safe Circle basic features (up to 3 contacts)',
  'Emergency Information',
  'Basic Incident History (recent 5 incidents)',
  'Community Safety Updates',
];

const PREMIUM_FEATURES = [
  'Everything in FREE',
  'Advanced AI Safety Dashboard',
  'Extended Incident History (full archive)',
  'Advanced Family Safety Tools (unlimited contacts)',
  'Additional Safety Analytics',
  'Premium Notifications',
  'Advanced Protection Features',
];

const PAYMENT_METHODS = [
  {
    id: 'JazzCash (Demo)',
    label: 'JazzCash Mobile Wallet (Demo)',
    instructions: 'Demo Account: 0300-0000000 (SAFEORA Prototype) — enter any test reference ID below.',
  },
  {
    id: 'EasyPaisa (Demo)',
    label: 'EasyPaisa Mobile Wallet (Demo)',
    instructions: 'Demo Account: 0345-0000000 (SAFEORA Prototype) — enter any test reference ID below.',
  },
  {
    id: 'Bank Transfer / Raast (Demo)',
    label: 'Bank Transfer / Raast ID (Demo)',
    instructions: 'Demo IBAN: PK00-DEMO-SAFEORA-1000 — enter any test reference number below.',
  },
  {
    id: 'Debit / Credit Card (Demo)',
    label: 'Debit / Credit Card Gateway (Demo)',
    instructions: 'Simulated gateway flow. Real production deployments use server-side gateway verification.',
  },
];

export const MembershipPage: React.FC<MembershipPageProps> = ({
  user,
  standalone = false,
  onActivated,
  onContinueDashboard,
  onOpenFreeSos,
}) => {
  const [showDemoCheckout, setShowDemoCheckout] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState(PAYMENT_METHODS[0].id);
  const [paymentReference, setPaymentReference] = useState('');
  const [loadingFree, setLoadingFree] = useState(false);
  const [loadingPremium, setLoadingPremium] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const status = user.membership.status;
  const isPremium = status === 'ACTIVE_PREMIUM_DEMO';
  const isFree = status === 'ACTIVE_FREE';
  const currentMethodObj =
    PAYMENT_METHODS.find((m) => m.id === selectedMethod) || PAYMENT_METHODS[0];

  const handleSelectFree = async () => {
    setError(null);
    setSuccessNotice(null);
    setLoadingFree(true);
    try {
      const res = await api.selectFreeMembership();
      setSuccessNotice(res.notice || 'SAFEORA FREE activated — no payment required.');
      onActivated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate SAFEORA FREE.');
    } finally {
      setLoadingFree(false);
    }
  };

  const handleActivatePremium = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    if (!paymentReference.trim()) {
      setError('Please enter a non-empty demo transaction or reference number.');
      return;
    }

    setLoadingPremium(true);
    try {
      const res = await api.activateDemoMembership({
        paymentMethod: selectedMethod,
        paymentReference: paymentReference.trim(),
      });
      setSuccessNotice('PREMIUM ACTIVE — DEMO. Redirecting to your safety dashboard…');
      setShowDemoCheckout(false);
      setPaymentReference('');
      onActivated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate demo membership.');
    } finally {
      setLoadingPremium(false);
    }
  };

  const statusLabel = isPremium
    ? 'PREMIUM ACTIVE — DEMO'
    : isFree
      ? 'FREE ACTIVE'
      : 'PLAN NOT SELECTED';

  return (
    <div className={standalone ? 'min-h-screen bg-[#070B14] text-[#F5F8FF] py-10 px-5 sm:px-8' : 'space-y-6'}>
      <div className={standalone ? 'max-w-6xl mx-auto space-y-7' : 'space-y-6'}>
        {standalone && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
            <SafeoraLogo variant="full" showTagline />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenFreeSos}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#FF3155] hover:bg-[#ff4666] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Emergency SOS (Always Free)
              </button>
            </div>
          </div>
        )}

        {/* Heading */}
        <div className={standalone ? 'text-center max-w-2xl mx-auto space-y-2' : 'space-y-1.5'}>
          <p className="text-xs font-mono-data font-semibold tracking-[0.16em] text-[#00D9FF]">
            {standalone ? 'SAFEORA DUAL MEMBERSHIP' : 'MEMBERSHIP MANAGEMENT'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5F8FF] tracking-tight">
            {standalone ? 'CHOOSE YOUR PROTECTION PLAN' : 'Your SAFEORA Protection Plan'}
          </h1>
          <p className="text-sm sm:text-base text-[#94A3B8]">
            {standalone
              ? 'Everyone deserves safety. Start for free or unlock advanced protection.'
              : 'Manage your current plan, review included safety capabilities, or upgrade to lifetime protection anytime.'}
          </p>
        </div>

        {/* Dashboard Current Membership Status Banner */}
        {!standalone && (
          <div className="safeora-panel rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                  isPremium
                    ? 'bg-[#3478FF]/18 border-[#00D9FF]/45 text-[#00D9FF]'
                    : 'bg-[#00D9FF]/12 border-[#00D9FF]/30 text-[#00D9FF]'
                }`}
              >
                {isPremium ? <ShieldCheck className="w-6 h-6" /> : <Shield className="w-6 h-6" />}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data">
                  <span className={isPremium ? 'text-[#00D6A0] font-bold' : 'text-[#00D9FF] font-bold'}>
                    {statusLabel}
                  </span>
                  <span className="text-[#64748B]">·</span>
                  <span className="text-[#94A3B8]">
                    {isPremium ? 'PKR 1,000 One-Time Lifetime (Demo)' : 'PKR 0 — Forever'}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#F5F8FF] mt-1">
                  {isPremium ? 'SAFEORA PROTECT' : 'SAFEORA FREE'}
                </h2>
                <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
                  {isPremium
                    ? `Active lifetime demo membership for ${user.fullName}. No recurring fees and no need to pay again.`
                    : `Free plan active for ${user.fullName}. Emergency SOS, Incident Reporting, Live Safety Map, and Emergency Information are always unlocked.`}
                </p>
              </div>
            </div>

            {isPremium ? (
              <div className="grid grid-cols-2 gap-3 text-xs shrink-0">
                <div className="rounded-xl bg-[#070B14] border border-white/[0.08] px-4 py-3">
                  <div className="text-[#94A3B8]">Method (Demo)</div>
                  <div className="mt-1 font-semibold text-[#F5F8FF] whitespace-nowrap">
                    {user.membership.paymentMethod || 'Demo Method'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#070B14] border border-white/[0.08] px-4 py-3">
                  <div className="text-[#94A3B8]">Demo Reference</div>
                  <div className="mt-1 font-mono-data font-semibold text-[#00D9FF] whitespace-nowrap">
                    {user.membership.paymentReference || 'DEMO-REF'}
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setShowDemoCheckout(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                Upgrade to Premium
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#FF3155]/12 border border-[#FF3155]/35 px-4 py-3 text-sm text-[#FF90A3]">
            {error}
          </div>
        )}

        {successNotice && (
          <div className="rounded-xl bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-4 py-3 text-sm text-[#6EE7B7]">
            {successNotice}
          </div>
        )}

        {/* Two Side-by-Side Membership Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* FREE PLAN — SAFEORA FREE */}
          <div className="rounded-2xl bg-[#0B1220] border border-[#00D9FF]/30 p-7 sm:p-8 flex flex-col justify-between transition-all hover:border-[#00D9FF]/55">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-mono-data font-semibold tracking-[0.16em] text-[#00D9FF]">
                    ESSENTIAL PROTECTION
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5F8FF] mt-1">
                    SAFEORA FREE
                  </h2>
                </div>
                {isFree && !isPremium && (
                  <span className="font-mono-data text-[11px] font-bold text-[#00D6A0] bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-2.5 py-1 rounded-lg whitespace-nowrap">
                    CURRENT PLAN
                  </span>
                )}
              </div>

              <div className="mt-5 pb-6 border-b border-white/[0.08]">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-data text-4xl font-bold text-[#F5F8FF] tabular-nums">
                    PKR 0
                  </span>
                  <span className="text-xs font-mono-data font-semibold text-[#00D9FF]">
                    — FOREVER
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#94A3B8]">
                  No card. No demo payment. Essential public safety stays free for every citizen.
                </p>
              </div>

              <div className="mt-6 space-y-3 text-sm text-[#CBD5E1]">
                {FREE_FEATURES.map((feature) => (
                  <div key={feature} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/[0.08]">
              {isPremium ? (
                <div className="text-xs text-[#94A3B8] py-3 text-center">
                  All SAFEORA FREE features are included in your lifetime SAFEORA PROTECT membership.
                </div>
              ) : isFree && !standalone ? (
                <button
                  type="button"
                  onClick={onContinueDashboard}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm bg-[#111C2D] border border-[#00D9FF]/45 text-[#00D9FF] hover:bg-[#00D9FF]/10 transition-colors cursor-pointer"
                >
                  Open Safety Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={loadingFree}
                  onClick={() => void handleSelectFree()}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm bg-[#111C2D] border border-[#00D9FF]/55 text-[#F5F8FF] hover:bg-[#00D9FF]/15 hover:border-[#00D9FF] transition-all cursor-pointer disabled:opacity-50"
                >
                  {loadingFree ? 'Activating Free Plan…' : 'CONTINUE WITH FREE'}
                  <ArrowRight className="w-4 h-4 text-[#00D9FF]" />
                </button>
              )}
            </div>
          </div>

          {/* PREMIUM PLAN — SAFEORA PROTECT */}
          <div className="relative rounded-2xl bg-gradient-to-b from-[#111C2D] via-[#0E182B] to-[#0A1324] border border-[#3478FF]/70 shadow-[0_0_48px_-14px_rgba(0,217,255,0.45)] p-7 sm:p-8 flex flex-col justify-between overflow-hidden">
            <div className="pointer-events-none absolute -top-24 -right-24 w-56 h-56 rounded-full bg-[#00D9FF]/15 blur-3xl" />

            <div className="relative">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-mono-data font-semibold tracking-[0.16em] text-[#00D9FF]">
                    ONE-TIME LIFETIME MEMBERSHIP
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F5F8FF] mt-1">
                    SAFEORA PROTECT
                  </h2>
                </div>
                {isPremium ? (
                  <span className="font-mono-data text-[11px] font-bold text-[#00D6A0] bg-[#00D6A0]/15 border border-[#00D6A0]/40 px-2.5 py-1 rounded-lg whitespace-nowrap">
                    PREMIUM ACTIVE — DEMO
                  </span>
                ) : (
                  <span className="font-mono-data text-[11px] font-bold text-[#00D9FF] bg-[#3478FF]/20 border border-[#00D9FF]/45 px-2.5 py-1 rounded-lg whitespace-nowrap">
                    LIFETIME
                  </span>
                )}
              </div>

              <div className="mt-5 pb-6 border-b border-white/[0.1]">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-data text-4xl font-bold text-[#F5F8FF] tabular-nums">
                    PKR 1,000
                  </span>
                  <span className="text-xs font-mono-data font-semibold text-[#00D6A0]">
                    ONE-TIME PAYMENT
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#CBD5E1]">
                  Pay once, stay protected for life. Prototype uses a clearly labelled DEMO PAYMENT flow — no real money received.
                </p>
              </div>

              <div className="mt-6 space-y-3 text-sm text-[#E2E8F0]">
                {PREMIUM_FEATURES.map((feature) => (
                  <div key={feature} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#00D6A0] shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mt-8 pt-6 border-t border-white/[0.1]">
              {isPremium ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-4 py-3 text-xs text-[#6EE7B7] font-medium flex items-center justify-between gap-2">
                    <span>PREMIUM ACTIVE — DEMO · Lifetime Access Unlocked</span>
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                  </div>
                  <button
                    type="button"
                    onClick={onContinueDashboard}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer"
                  >
                    Open Live Safety Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setShowDemoCheckout(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all shadow-[0_0_24px_-6px_rgba(0,217,255,0.65)] cursor-pointer"
                >
                  {isFree ? 'UPGRADE TO LIFETIME PREMIUM' : 'GET LIFETIME PREMIUM'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Demo Payment Checkout Panel (revealed when GET LIFETIME PREMIUM is clicked) */}
        {!isPremium && showDemoCheckout && (
          <div className="safeora-panel-glow rounded-2xl p-6 sm:p-7 space-y-5 border border-[#00D9FF]/50">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data text-[#00D9FF]">
                  <Info className="w-4 h-4" />
                  <span className="font-bold">DEMO PAYMENT — NO REAL MONEY RECEIVED</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#F5F8FF] mt-1">
                  Activate SAFEORA PROTECT (PKR 1,000 Lifetime — Demo)
                </h3>
                <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
                  Select a demo payment method and enter any non-empty demo transaction reference to test Premium activation. Production payments require a genuine gateway with server-side verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoCheckout(false)}
                aria-label="Close demo payment checkout"
                className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F5F8FF] hover:bg-white/[0.05] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleActivatePremium} className="space-y-5">
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  1. Select Payment Method (Demo)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PAYMENT_METHODS.map((method) => {
                    const active = selectedMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setSelectedMethod(method.id)}
                        className={`text-left rounded-xl px-4 py-3 border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#00D9FF]/12 border-[#00D9FF] text-[#F5F8FF]'
                            : 'bg-[#070B14] border-white/[0.08] text-[#94A3B8] hover:border-white/[0.2]'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <CreditCard className="w-3.5 h-3.5 text-[#00D9FF] shrink-0" />
                          <span>{method.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4 text-xs text-[#CBD5E1]">
                <span className="font-semibold text-[#00D9FF]">Demo Instructions:</span>{' '}
                {currentMethodObj.instructions}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  2. Enter Demo Transaction / Reference Number
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. DEMO-TXN-2026-901"
                    className="flex-1 rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm font-mono-data text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentReference(`DEMO-REF-${Math.floor(100000 + Math.random() * 900000)}`)
                    }
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#111C2D] border border-white/[0.12] text-[#CBD5E1] hover:border-[#00D9FF]/40 hover:text-[#F5F8FF] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Generate Demo Ref
                  </button>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#00D9FF]">
                  DEMO PAYMENT — NO REAL MONEY RECEIVED
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowDemoCheckout(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#F5F8FF] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loadingPremium}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {loadingPremium ? 'Activating…' : 'Confirm Demo Payment'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Always-Free Emergency Access Commitment */}
        <div className="rounded-2xl bg-[#FF3155]/10 border border-[#FF3155]/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FF3155] shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-sm font-bold text-[#F5F8FF]">
                Always-Free Emergency Access Guarantee
              </p>
              <p className="text-xs text-[#CBD5E1] mt-0.5 leading-relaxed">
                Emergency SOS, basic incident reporting, emergency information, and core safety access are NEVER locked behind payment. Both SAFEORA FREE and SAFEORA PROTECT members always have full emergency access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenFreeSos}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#FF3155] hover:bg-[#ff4666] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Free SOS
          </button>
        </div>
      </div>
    </div>
  );
};

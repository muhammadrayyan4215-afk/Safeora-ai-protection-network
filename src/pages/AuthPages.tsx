import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { SafeoraLogo } from '../components/SafeoraLogo';
import { api, type AuthResponse } from '../lib/api';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthPagesProps {
  initialMode: AuthMode;
  onSuccess: (auth: AuthResponse) => void;
  onBackHome: () => void;
  onOpenFreeSos: () => void;
}

const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar'];

export const AuthPages: React.FC<AuthPagesProps> = ({
  initialMode,
  onSuccess,
  onBackHome,
  onOpenFreeSos,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Signup / Login form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Reset flow
  const [resetCode, setResetCode] = useState('');
  const [demoIssuedCode, setDemoIssuedCode] = useState<string | null>(null);

  const clearFeedback = () => {
    setError(null);
    setInfoMessage(null);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.signup({ fullName, email, phone, city, password, confirmPassword });
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      setInfoMessage(res.message);
      if (res.demoResetCode) {
        setDemoIssuedCode(res.demoResetCode);
        setResetCode(res.demoResetCode);
      }
      setMode('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.resetPassword({ resetCode, newPassword: password, confirmPassword });
      setInfoMessage(res.message);
      setPassword('');
      setConfirmPassword('');
      setMode('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoPersona = async (
    persona: 'member' | 'free_citizen' | 'responder' | 'org_admin' | 'system_admin',
  ) => {
    clearFeedback();
    setLoading(true);
    try {
      const res = await api.demoSession(persona);
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to launch demo persona.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F5F8FF] flex flex-col">
      {/* Minimal top strip */}
      <div className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-[#F5F8FF] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to SAFEORA
        </button>

        <button
          type="button"
          onClick={onOpenFreeSos}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF3155]/15 border border-[#FF3155]/40 text-[#FF6B84] hover:bg-[#FF3155]/25 transition-colors cursor-pointer whitespace-nowrap"
        >
          Free Emergency SOS
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-6">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Auth Card */}
          <div className="lg:col-span-7 safeora-panel-glow rounded-2xl p-6 sm:p-8">
            <SafeoraLogo variant="full" showTagline />

            <div className="mt-6 flex items-center gap-1 p-1 bg-[#070B14] border border-white/[0.08] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setMode('login');
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                    : 'text-[#94A3B8] hover:text-[#F5F8FF]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setMode('signup');
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                    : 'text-[#94A3B8] hover:text-[#F5F8FF]'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setMode('forgot');
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'forgot' || mode === 'reset'
                    ? 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                    : 'text-[#94A3B8] hover:text-[#F5F8FF]'
                }`}
              >
                Reset Password
              </button>
            </div>

            {error && (
              <div className="mt-5 rounded-xl bg-[#FF3155]/12 border border-[#FF3155]/35 px-4 py-3 text-sm text-[#FF90A3]">
                {error}
              </div>
            )}

            {infoMessage && (
              <div className="mt-5 rounded-xl bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-4 py-3 text-sm text-[#6EE7B7]">
                {infoMessage}
              </div>
            )}

            {/* LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F5F8FF]">Sign in to SAFEORA</h1>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Returning members with an active membership go directly to the live safety dashboard.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#CBD5E1]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('forgot');
                      }}
                      className="text-xs text-[#00D9FF] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Signing in…' : 'Sign In'}
                </button>
              </form>
            )}

            {/* SIGN UP */}
            {mode === 'signup' && (
              <form onSubmit={handleSignup} className="mt-6 space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F5F8FF]">Join the Protection Network</h1>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Create your SAFEORA account. Next, choose SAFEORA FREE (PKR 0 forever) or upgrade to SAFEORA PROTECT (PKR 1,000 lifetime demo).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Ayesha Siddiqui"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 300 0000000"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Password (8+ chars)</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Confirm Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Creating account…' : 'Create Account & Continue'}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="mt-6 space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F5F8FF]">Forgot Password</h1>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Enter your registered email address to issue a one-time password reset code.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Registered Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Generating reset code…' : 'Generate Reset Code'}
                </button>
              </form>
            )}

            {/* PASSWORD RESET */}
            {mode === 'reset' && (
              <form onSubmit={handleReset} className="mt-6 space-y-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#F5F8FF]">Set New Password</h1>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Enter your one-time reset code and choose a new password. Existing sessions will be signed out for security.
                  </p>
                </div>

                {demoIssuedCode && (
                  <div className="rounded-xl bg-[#00D9FF]/10 border border-[#00D9FF]/30 px-4 py-3 text-xs text-[#CBD5E1]">
                    <span className="font-semibold text-[#00D9FF]">Demo Reset Code:</span>{' '}
                    <span className="font-mono-data text-[#F5F8FF] font-bold">{demoIssuedCode}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    placeholder="RST-XXXXXXXX"
                    className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm font-mono-data text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Updating password…' : 'Update Password'}
                </button>
              </form>
            )}
          </div>

          {/* Right: Judge Demo Role Switcher & Security Info */}
          <div className="lg:col-span-5 space-y-5">
            <div className="safeora-panel rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#F5F8FF]">
                  Quick Demo Access (Judges)
                </h2>
                <span className="font-mono-data text-[11px] text-[#00D9FF]">DEMO MODE</span>
              </div>
              <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
                Explore role-based access control and every user journey instantly without typing credentials.
              </p>

              <div className="mt-4 space-y-2.5">
                {[
                  {
                    persona: 'member' as const,
                    title: 'Premium SAFEORA Member',
                    desc: 'PREMIUM ACTIVE — DEMO → opens Dashboard directly',
                  },
                  {
                    persona: 'free_citizen' as const,
                    title: 'Free Citizen (SAFEORA FREE)',
                    desc: 'FREE ACTIVE → opens Dashboard & test Upgrade to Premium',
                  },
                  {
                    persona: 'responder' as const,
                    title: 'Authorized Responder / Operator',
                    desc: 'Verify AI incidents, assign units, update status',
                  },
                  {
                    persona: 'org_admin' as const,
                    title: 'Organization Admin',
                    desc: 'Manage partner rescue teams & verification',
                  },
                  {
                    persona: 'system_admin' as const,
                    title: 'System Admin (Command Center)',
                    desc: 'Full admin console, role control, & audit logs',
                  },
                ].map((item) => (
                  <button
                    key={item.persona}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoPersona(item.persona)}
                    className="w-full text-left rounded-xl bg-[#070B14] border border-white/[0.08] hover:border-[#00D9FF]/45 px-4 py-3 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#F5F8FF]">{item.title}</span>
                      <UserCheck className="w-4 h-4 text-[#00D9FF]" />
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="safeora-panel rounded-2xl p-5 space-y-3 text-xs text-[#94A3B8]">
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
                <span>Passwords are salted and hashed on the server using scrypt; plaintext credentials are never exposed.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-[#3478FF] shrink-0 mt-0.5" />
                <span>Session tokens are verified server-side and held strictly in application memory.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#00D6A0] shrink-0 mt-0.5" />
                <span>Every privileged action is recorded in the Admin Command Center audit trail.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  Eye,
  HeartHandshake,
  Lock,
  MapPin,
  Radio,
  Shield,
  Users,
} from 'lucide-react';
import { SafeoraLogo } from '../components/SafeoraLogo';
import { SAFEORA_ASSETS } from '../lib/assets';

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'signup') => void;
  onQuickDemo: (persona: 'member' | 'system_admin' | 'responder') => void;
  onOpenFreeSos: () => void;
  demoLoading?: boolean;
}

const FEATURES = [
  {
    index: '01',
    title: 'AI-Powered Safety Monitoring',
    summary:
      'Continuously reviews authorized camera streams and incoming reports to flag possible fire, road accidents, or apparent distress for human operators.',
    detail: 'Every AI detection is labelled a possible incident and verified by trained people before action.',
    icon: Eye,
    span: 'lg:col-span-2',
  },
  {
    index: '02',
    title: 'Connected CCTV Network',
    summary:
      'Citizens and businesses voluntarily connect cameras they own or have explicit written authorization to share.',
    detail: 'Private stream credentials never leave encrypted server relays, and access can be revoked anytime.',
    icon: Camera,
    span: 'lg:col-span-1',
  },
  {
    index: '03',
    title: 'Emergency SOS',
    summary:
      'One-tap standard or discreet Silent SOS with optional GPS location sharing and immediate Safe Circle notifications.',
    detail: 'Basic Emergency SOS and local emergency numbers stay 100% free for every citizen.',
    icon: AlertTriangle,
    span: 'lg:col-span-1',
  },
  {
    index: '04',
    title: 'Smart Incident Detection',
    summary:
      'Structured incident records capture event time, category, authorized camera reference, location, and audit timeline without duplicate clutter.',
    detail: 'Never identifies people as criminals or infers guilt—focused strictly on safety events.',
    icon: Radio,
    span: 'lg:col-span-2',
  },
  {
    index: '05',
    title: 'Police and Rescue Coordination',
    summary:
      'Connects verified incidents with authorized police units, ambulances, fire stations, rescue services, and registered help foundations.',
    detail: 'Tracks responder availability, assignment, arrival status, and resolution in one shared timeline.',
    icon: Shield,
    span: 'lg:col-span-2',
  },
  {
    index: '06',
    title: 'Safe Circle',
    summary:
      'Keep family members and trusted neighbors informed with user-controlled location check-ins and instant emergency alerts.',
    detail: 'Zero silent tracking—you control who sees your location and when.',
    icon: Users,
    span: 'lg:col-span-1',
  },
  {
    index: '07',
    title: 'Live Safety Map',
    summary:
      'Interactive dark metropolitan map displaying nearby police stations, hospitals, fire stations, rescue hubs, authorized cameras, and active incidents.',
    detail: 'Filter layers, locate yourself with GPS, and inspect live incident timelines directly from the map.',
    icon: MapPin,
    span: 'lg:col-span-1',
  },
  {
    index: '08',
    title: 'Community Protection',
    summary:
      'Neighbors, local businesses, and volunteer help foundations collaborate through verified reports to make every district safer together.',
    detail: 'Privacy-first architecture with full audit logs and role-based access control.',
    icon: HeartHandshake,
    span: 'lg:col-span-2',
  },
];

const WORKFLOW_STEPS = [
  {
    stage: 'DETECT',
    title: 'Identify Possible Risk',
    text: 'Authorized cameras, SOS triggers, or citizen reports flag a possible safety event.',
  },
  {
    stage: 'VERIFY',
    title: 'Human Review First',
    text: 'Trained operators inspect permitted evidence to confirm real emergencies and filter false alarms.',
  },
  {
    stage: 'ALERT',
    title: 'Route Trusted Alerts',
    text: 'Verified incidents notify Safe Circle contacts and the right regional command queue.',
  },
  {
    stage: 'RESPOND',
    title: 'Coordinate Help',
    text: 'Authorized police, rescue, fire, or help foundation units accept and update live status.',
  },
  {
    stage: 'PROTECT',
    title: 'Resolve & Archive',
    text: 'Every step is logged transparently until the community is safe and the incident closes.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateAuth,
  onQuickDemo,
  onOpenFreeSos,
  demoLoading = false,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F5F8FF] flex flex-col">
      {/* Top Bar Contract: 3 zones separated cleanly */}
      <header className="sticky top-0 z-40 bg-[#070B14]/88 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D9FF] rounded-lg">
            <SafeoraLogo variant="compact" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a href="#workflow" className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#protection" className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0">
              Protection
            </a>
            <a href="#membership" className="hover:text-[#F5F8FF] transition-colors whitespace-nowrap shrink-0">
              Membership
            </a>
            <button
              type="button"
              onClick={onOpenFreeSos}
              className="text-[#FF3155] hover:text-[#ff5977] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Free SOS
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join SAFEORA
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-white/[0.07]">
        {/* Dark City Background */}
        <div className="absolute inset-0 pointer-events-none">
          {!heroImgFailed ? (
            <img
              src={SAFEORA_ASSETS.heroCity}
              alt="Futuristic dark metropolitan skyline connected by an optical safety network"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover opacity-35"
            />
          ) : (
            <div className="w-full h-full bg-[radial-gradient(ellipse_at_top,#122442_0%,#070B14_70%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/85 via-[#070B14]/75 to-[#070B14]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(0,217,255,0.14),transparent_48%),radial-gradient(circle_at_80%_30%,rgba(52,120,255,0.16),transparent_45%)]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <SafeoraLogo variant="hero" />

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.08] text-[#F5F8FF] max-w-2xl">
                ONE NETWORK.{' '}
                <span className="bg-gradient-to-r from-[#00D9FF] via-[#60A5FA] to-[#3478FF] bg-clip-text text-transparent">
                  EVERYONE PROTECTED.
                </span>
              </h1>

              <p className="text-lg sm:text-xl text-[#CBD5E1] leading-relaxed max-w-2xl">
                Your city. Your community. Your protection — connected through one intelligent safety network.
              </p>

              <p className="text-sm text-[#94A3B8] max-w-xl leading-relaxed">
                SAFEORA brings together authorized CCTV cameras, free emergency SOS, AI-assisted incident analysis,
                human verification, and partner rescue teams into one transparent protection ecosystem.
              </p>

              {/* Primary Hero Actions */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all shadow-[0_10px_30px_-10px_rgba(0,217,255,0.55)] cursor-pointer whitespace-nowrap"
                >
                  Join SAFEORA
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href="#protection"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-[#111C2D]/90 border border-white/[0.12] text-[#F5F8FF] hover:border-[#00D9FF]/50 hover:bg-[#16253C] transition-all whitespace-nowrap"
                >
                  Explore Protection
                </a>

                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl font-medium text-sm text-[#CBD5E1] hover:text-[#00D9FF] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>

              {/* Interactive Judge Demo Entry */}
              <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center gap-3">
                <span className="text-xs font-medium text-[#94A3B8]">
                  Interactive Prototype Demo Mode:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={demoLoading}
                    onClick={() => onQuickDemo('member')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111C2D] border border-[#00D9FF]/30 text-[#00D9FF] hover:bg-[#00D9FF]/10 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {demoLoading ? 'Launching…' : 'Open Member Dashboard'}
                  </button>
                  <button
                    type="button"
                    disabled={demoLoading}
                    onClick={() => onQuickDemo('system_admin')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111C2D] border border-[#3478FF]/35 text-[#93C5FD] hover:bg-[#3478FF]/15 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Open Admin Command Center
                  </button>
                  <button
                    type="button"
                    onClick={onOpenFreeSos}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF3155]/15 border border-[#FF3155]/40 text-[#FF6B84] hover:bg-[#FF3155]/25 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Emergency SOS (Always Free)
                  </button>
                </div>
              </div>
            </div>

            {/* Animated AI Protection Network Visualization */}
            <div className="lg:col-span-5">
              <div className="safeora-panel-glow rounded-2xl p-6 relative overflow-hidden">
                <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-4">
                  <span className="font-semibold text-[#F5F8FF]">AI Protection Network Topology</span>
                  <span className="font-mono-data text-[#00D9FF]">DEMO MODE</span>
                </div>

                {/* Bespoke Animated SVG Mesh */}
                <div className="relative rounded-xl bg-[#070B14] border border-white/[0.06] p-4">
                  <svg
                    viewBox="0 0 420 290"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Animated visualization of SAFEORA connecting CCTV cameras, Emergency SOS, AI verification, Safe Circle, and Responders"
                  >
                    <defs>
                      <radialGradient id="meshCenter" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="lineCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.2" />
                        <stop offset="50%" stopColor="#00D9FF" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#3478FF" stopOpacity="0.2" />
                      </linearGradient>
                    </defs>

                    {/* Background concentric range rings */}
                    <circle cx="210" cy="145" r="115" fill="url(#meshCenter)" />
                    <circle cx="210" cy="145" r="108" stroke="#3478FF" strokeOpacity="0.16" strokeDasharray="4 6" fill="none" />
                    <circle cx="210" cy="145" r="72" stroke="#00D9FF" strokeOpacity="0.2" fill="none" />
                    <circle cx="210" cy="145" r="38" stroke="#00D9FF" strokeOpacity="0.32" fill="none" />

                    {/* Animated data paths connecting nodes to SAFEORA Core */}
                    <g stroke="url(#lineCyan)" strokeWidth="1.6" fill="none">
                      <path id="p1" d="M72 68 Q140 105 210 145" />
                      <path id="p2" d="M348 68 Q280 105 210 145" />
                      <path id="p3" d="M68 222 Q138 185 210 145" />
                      <path id="p4" d="M352 222 Q282 185 210 145" />
                      <path id="p5" d="M210 34 L210 145" />
                    </g>

                    {/* Animated light pulses traveling along connections */}
                    <circle r="3.2" fill="#00D9FF">
                      <animateMotion dur="2.8s" repeatCount="indefinite" path="M72 68 Q140 105 210 145" />
                    </circle>
                    <circle r="3.2" fill="#FF3155">
                      <animateMotion dur="2.4s" repeatCount="indefinite" path="M68 222 Q138 185 210 145" />
                    </circle>
                    <circle r="3.2" fill="#00D6A0">
                      <animateMotion dur="3.1s" repeatCount="indefinite" path="M210 145 Q282 185 352 222" />
                    </circle>
                    <circle r="3.2" fill="#3478FF">
                      <animateMotion dur="2.9s" repeatCount="indefinite" path="M210 145 Q280 105 348 68" />
                    </circle>

                    {/* Center Core Shield */}
                    <circle cx="210" cy="145" r="26" fill="#0B1220" stroke="#00D9FF" strokeWidth="2" />
                    <text x="210" y="143" textAnchor="middle" fill="#F5F8FF" fontSize="9.5" fontWeight="700" letterSpacing="1.4">
                      SAFEORA
                    </text>
                    <text x="210" y="155" textAnchor="middle" fill="#00D9FF" fontSize="7" fontWeight="600">
                      AI CORE
                    </text>

                    {/* Satellite Nodes */}
                    <g>
                      <rect x="16" y="46" width="112" height="36" rx="8" fill="#111C2D" stroke="#00D9FF" strokeOpacity="0.4" />
                      <text x="72" y="62" textAnchor="middle" fill="#F5F8FF" fontSize="9" fontWeight="600">Authorized CCTV</text>
                      <text x="72" y="74" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Consent-verified feeds</text>
                    </g>

                    <g>
                      <rect x="292" y="46" width="112" height="36" rx="8" fill="#111C2D" stroke="#3478FF" strokeOpacity="0.45" />
                      <text x="348" y="62" textAnchor="middle" fill="#F5F8FF" fontSize="9" fontWeight="600">Human Operators</text>
                      <text x="348" y="74" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Verify every alert</text>
                    </g>

                    <g>
                      <rect x="14" y="206" width="112" height="36" rx="8" fill="#111C2D" stroke="#FF3155" strokeOpacity="0.5" />
                      <text x="70" y="222" textAnchor="middle" fill="#F5F8FF" fontSize="9" fontWeight="600">Emergency SOS</text>
                      <text x="70" y="234" textAnchor="middle" fill="#FF6B84" fontSize="7.5">Always free access</text>
                    </g>

                    <g>
                      <rect x="294" y="206" width="112" height="36" rx="8" fill="#111C2D" stroke="#00D6A0" strokeOpacity="0.45" />
                      <text x="350" y="222" textAnchor="middle" fill="#F5F8FF" fontSize="9" fontWeight="600">Police & Rescue</text>
                      <text x="350" y="234" textAnchor="middle" fill="#00D6A0" fontSize="7.5">Coordinated response</text>
                    </g>

                    <g>
                      <rect x="150" y="10" width="120" height="30" rx="8" fill="#111C2D" stroke="#94A3B8" strokeOpacity="0.3" />
                      <text x="210" y="29" textAnchor="middle" fill="#E2E8F0" fontSize="8.5" fontWeight="600">Safe Circle Contacts</text>
                    </g>
                  </svg>
                </div>

                {/* Transparent summary below visual */}
                <div className="mt-4 grid grid-cols-3 gap-3 text-left">
                  <div className="rounded-lg bg-[#0B1220] border border-white/[0.06] p-3">
                    <div className="font-mono-data text-sm font-semibold text-[#00D9FF]">5 Stages</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">Detect to Protect</div>
                  </div>
                  <div className="rounded-lg bg-[#0B1220] border border-white/[0.06] p-3">
                    <div className="font-mono-data text-sm font-semibold text-[#00D6A0]">PKR 1,000</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">One-time lifetime</div>
                  </div>
                  <div className="rounded-lg bg-[#0B1220] border border-white/[0.06] p-3">
                    <div className="font-mono-data text-sm font-semibold text-[#FF6B84]">Free SOS</div>
                    <div className="text-[11px] text-[#94A3B8] mt-0.5">Open to everyone</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5-Stage Protection Workflow */}
      <section id="workflow" className="py-16 lg:py-20 border-b border-white/[0.07] bg-[#0B1220]/50">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#00D9FF]">
              THE AI PROTECTION WORKFLOW
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F8FF]">
              From possible signal to verified protection
            </h2>
            <p className="mt-3 text-[#94A3B8] leading-relaxed">
              Technology assists faster awareness, while authorized human operators stay firmly in control of verification and dispatch decisions.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div
                key={step.stage}
                className="safeora-panel rounded-xl p-5 flex flex-col justify-between hover:border-[#00D9FF]/35 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono-data">
                    <span className="text-[#00D9FF] font-semibold">{step.stage}</span>
                    <span className="text-[#94A3B8]">0{idx + 1}</span>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-[#F5F8FF]">{step.title}</h3>
                  <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 Core Protection Features — Asymmetric Bento Grid */}
      <section id="protection" className="py-16 lg:py-24 border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#00D9FF]">
                PLATFORM CAPABILITIES
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F8FF]">
                Built for everyday citizens, operators, and responders
              </h2>
              <p className="mt-3 text-[#94A3B8] leading-relaxed">
                Every feature is explained in plain language with privacy controls, consent safeguards, and clear audit accountability.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#00D9FF] hover:text-[#67E8F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              Create your account
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.index}
                  className={`safeora-panel rounded-2xl p-6 flex flex-col justify-between hover:border-[#00D9FF]/35 transition-all ${feat.span}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono-data text-xs text-[#94A3B8]">{feat.index}</span>
                      <div className="w-9 h-9 rounded-lg bg-[#0B1220] border border-white/[0.08] flex items-center justify-center text-[#00D9FF]">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-[#F5F8FF]">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#CBD5E1] leading-relaxed">{feat.summary}</p>
                  </div>
                  <p className="mt-4 pt-4 border-t border-white/[0.07] text-xs text-[#94A3B8]">
                    {feat.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dual Membership (FREE + PREMIUM) & Always-Free Emergency Access */}
      <section id="membership" className="py-16 lg:py-24 bg-[#0B1220]/60">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#00D9FF]">
              SAFEORA PLANS
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-[#F5F8FF]">
              CHOOSE YOUR PROTECTION PLAN
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#94A3B8]">
              Everyone deserves safety. Start for free or unlock advanced protection.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* SAFEORA FREE */}
            <div className="rounded-2xl bg-[#0B1220] border border-[#00D9FF]/30 p-8 flex flex-col justify-between hover:border-[#00D9FF]/55 transition-colors">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-data font-semibold tracking-[0.16em] text-[#00D9FF]">
                      ESSENTIAL PROTECTION
                    </p>
                    <h3 className="mt-1.5 font-display text-3xl font-extrabold text-[#F5F8FF]">
                      SAFEORA FREE
                    </h3>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="font-mono-data text-3xl font-bold text-[#F5F8FF]">PKR 0</div>
                    <div className="text-xs font-mono-data text-[#00D9FF] font-semibold">FOREVER</div>
                  </div>
                </div>

                <div className="mt-6 space-y-3 text-sm text-[#CBD5E1]">
                  {[
                    'Free account registration & Basic Safety Dashboard',
                    'Live Safety Map & Emergency Information',
                    'Emergency SOS & Emergency Incident Reporting',
                    'Safe Circle basic features (up to 3 trusted contacts)',
                    'Basic Incident History & Community Safety Updates',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#94A3B8]">No payment ever required.</p>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="px-6 py-3 rounded-xl font-semibold text-sm bg-[#111C2D] border border-[#00D9FF]/50 text-[#F5F8FF] hover:bg-[#00D9FF]/15 transition-all cursor-pointer whitespace-nowrap"
                >
                  Start With Free
                </button>
              </div>
            </div>

            {/* SAFEORA PROTECT */}
            <div className="relative safeora-panel-glow border-[#3478FF]/70 rounded-2xl p-8 flex flex-col justify-between overflow-hidden">
              <div className="pointer-events-none absolute -top-24 -right-24 w-56 h-56 rounded-full bg-[#00D9FF]/15 blur-3xl" />
              <div className="relative">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-data font-semibold tracking-[0.16em] text-[#00D9FF]">
                      ONE-TIME LIFETIME MEMBERSHIP
                    </p>
                    <h3 className="mt-1.5 font-display text-3xl font-extrabold text-[#F5F8FF]">
                      SAFEORA PROTECT
                    </h3>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="font-mono-data text-3xl font-bold text-[#F5F8FF]">PKR 1,000</div>
                    <div className="text-xs text-[#00D6A0] font-semibold">One-time lifetime</div>
                  </div>
                </div>

                <div className="mt-6 space-y-3 text-sm text-[#E2E8F0]">
                  {[
                    'Everything in SAFEORA FREE',
                    'Advanced AI Safety Dashboard & Additional Analytics',
                    'Extended Incident History (full archive)',
                    'Advanced Family Safety Tools (unlimited contacts)',
                    'Premium Notifications & Advanced Protection Features',
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#00D6A0] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative mt-8 pt-6 border-t border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#94A3B8]">
                  Prototype uses <strong className="text-[#F5F8FF]">DEMO PAYMENT</strong> — no real money received.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signup')}
                  className="px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                >
                  Get Lifetime Premium
                </button>
              </div>
            </div>
          </div>

          {/* Always-Free Emergency Access Commitment */}
          <div className="safeora-panel rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-[#FF3155]/25">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#FF3155]/15 border border-[#FF3155]/35 flex items-center justify-center text-[#FF3155] shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold text-[#F5F8FF]">
                  Basic Emergency SOS Is Always Free
                </h3>
                <p className="mt-1 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
                  Emergency SOS, basic incident reporting, and verified emergency phone directories (Police 15 · Rescue 1122 · Ambulance 115 · Fire 16 · International 911/112) are never locked behind payment.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#94A3B8] mr-2">
                <Lock className="w-3.5 h-3.5 text-[#00D9FF]" />
                <span>Consent & RBAC enforced</span>
              </div>
              <button
                type="button"
                onClick={onOpenFreeSos}
                className="py-3 px-5 rounded-xl font-semibold text-sm bg-[#FF3155] hover:bg-[#ff4666] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Free Emergency SOS
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.07] bg-[#070B14] py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <SafeoraLogo variant="full" showTagline />
          <div className="text-xs text-[#94A3B8] max-w-lg leading-relaxed md:text-right">
            SAFEORA Prototype (DEMO MODE). Simulated CCTV feeds, demo AI detections, demo membership activation,
            and demo responder dispatch do not represent live external emergency dispatch or real monetary payments.
          </div>
        </div>
      </footer>
    </div>
  );
};

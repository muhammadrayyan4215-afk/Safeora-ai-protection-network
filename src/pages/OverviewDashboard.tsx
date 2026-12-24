import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Eye,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { SafetyMap } from '../components/SafetyMap';
import { api, type MapOverviewResponse } from '../lib/api';
import type { IncidentRecord, SafeCircleContact, UserProfile } from '../shared/types';

export type NavSection =
  | 'overview'
  | 'map'
  | 'ai-monitoring'
  | 'cctv'
  | 'sos'
  | 'incidents'
  | 'safe-circle'
  | 'responders'
  | 'organizations'
  | 'assistant'
  | 'notifications'
  | 'membership'
  | 'profile'
  | 'settings'
  | 'admin';

interface OverviewDashboardProps {
  user: UserProfile;
  mapData: MapOverviewResponse;
  safeCircleContacts: SafeCircleContact[];
  onNavigate: (section: NavSection) => void;
  onSelectIncident: (incident: IncidentRecord) => void;
  onRefreshAll: () => Promise<void>;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  user,
  mapData,
  safeCircleContacts,
  onNavigate,
  onSelectIncident,
  onRefreshAll,
}) => {
  // Interactive Judges 4-Step End-to-End Scenario Runner
  const [demoStep, setDemoStep] = useState<number>(0);
  const [demoIncident, setDemoIncident] = useState<IncidentRecord | null>(null);
  const [demoSummary, setDemoSummary] = useState<string | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);

  const activeIncidents = mapData.incidents.filter(
    (i) => !['Resolved', 'Rejected / False Alarm'].includes(i.status),
  );
  const onlineCameras = mapData.cameras.filter((c) => c.status === 'online');
  const availableResponders = mapData.responders.filter((r) => r.status === 'Available');
  const isPremium = user.membership.status === 'ACTIVE_PREMIUM_DEMO';
  const verifiedCount = mapData.incidents.filter(
    (i) => i.verificationStatus === 'Verified by Operator',
  ).length;
  const resolvedCount = mapData.incidents.filter((i) => i.status === 'Resolved').length;
  const categoryBreakdown = Array.from(
    mapData.incidents.reduce<Map<string, number>>((acc, item) => {
      acc.set(item.category, (acc.get(item.category) || 0) + 1);
      return acc;
    }, new Map()),
  ).sort((a, b) => b[1] - a[1]);

  const handleAdvanceJudgeDemo = async () => {
    setDemoBusy(true);
    try {
      const nextStep = demoStep >= 4 ? 1 : demoStep + 1;
      const res = await api.runDemoScenarioStep(nextStep, nextStep === 1 ? undefined : demoIncident?.id);
      setDemoStep(nextStep);
      setDemoIncident(res.incident);
      setDemoSummary(res.stageSummary);
      setFocusCoords({ lat: res.incident.lat, lng: res.incident.lng, zoom: 15 });
      await onRefreshAll();
    } catch (err) {
      setDemoSummary(err instanceof Error ? err.message : 'Unable to advance demo scenario.');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = () => {
    setDemoStep(0);
    setDemoIncident(null);
    setDemoSummary(null);
  };

  const stepLabels = [
    'Start Demo: AI Detects Possible Incident',
    'Step 2: Operator Verifies Incident',
    'Step 3: Assign Responder & Respond',
    'Step 4: Resolve & Complete Timeline',
    'Run New Demo Scenario',
  ];

  const cards = [
    {
      title: 'AI Monitoring Status',
      value: 'Active (Demo)',
      accent: 'text-[#00D9FF]',
      explanation: 'AI is analyzing authorized safety feeds and incoming reports.',
      icon: Eye,
      target: 'ai-monitoring' as NavSection,
    },
    {
      title: 'Active Incidents',
      value: `${activeIncidents.length} Open`,
      accent: activeIncidents.length > 0 ? 'text-[#FF3155]' : 'text-[#00D6A0]',
      explanation: 'Possible incidents awaiting verification or response.',
      icon: AlertTriangle,
      target: 'incidents' as NavSection,
    },
    {
      title: 'Connected Cameras',
      value: `${onlineCameras.length} Online`,
      accent: 'text-[#00D9FF]',
      explanation: 'Authorized cameras registered in your protection network.',
      icon: Camera,
      target: 'cctv' as NavSection,
    },
    {
      title: 'Available Responders',
      value: `${availableResponders.length} Ready`,
      accent: 'text-[#00D6A0]',
      explanation: 'Partner police, rescue, fire, and foundation units on standby (Demo).',
      icon: Shield,
      target: 'responders' as NavSection,
    },
    {
      title: 'Community Safety Status',
      value: activeIncidents.some((i) => i.priority === 'Critical') ? 'Elevated (Demo)' : 'Monitored (Demo)',
      accent: 'text-[#3478FF]',
      explanation: 'District readiness across verified reports and emergency hubs.',
      icon: CheckCircle2,
      target: 'organizations' as NavSection,
    },
    {
      title: 'Safe Circle Status',
      value: `${safeCircleContacts.length} Trusted`,
      accent: 'text-[#00D6A0]',
      explanation: user.locationSharingEnabled
        ? 'Voluntary location check-ins enabled for permitted contacts.'
        : 'Trusted contacts configured · location sharing off until you choose.',
      icon: Users,
      target: 'safe-circle' as NavSection,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Interactive Judge Demo Scenario Strip */}
      <div className="safeora-panel rounded-2xl px-5 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono-data font-semibold text-[#00D9FF]">INTERACTIVE DEMO SCENARIO</span>
            <span className="text-[#64748B]">·</span>
            <span className="text-[#94A3B8]">DETECT → VERIFY → ALERT → RESPOND → PROTECT</span>
          </div>
          <p className="text-sm text-[#CBD5E1]">
            {demoSummary
              ? `${demoSummary} ${demoIncident ? `(${demoIncident.id})` : ''}`
              : 'Walk through the complete 5-stage AI safety lifecycle live on the map—clearly labelled as simulated demo activity.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={demoBusy}
            onClick={handleAdvanceJudgeDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {demoBusy ? 'Updating…' : stepLabels[demoStep]}
          </button>

          {demoIncident && (
            <button
              type="button"
              onClick={() => onSelectIncident(demoIncident)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#111C2D] border border-[#00D9FF]/35 text-[#00D9FF] hover:bg-[#00D9FF]/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              View Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          {demoStep > 0 && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#94A3B8] hover:text-[#F5F8FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Centerpiece: Large Dark Metropolitan Safety Map (~70% of desktop viewport) */}
      <SafetyMap
        cityCenters={mapData.cityCenters}
        emergencyPois={mapData.emergencyPois}
        cameras={mapData.cameras}
        incidents={mapData.incidents}
        responders={mapData.responders}
        defaultCity={user.city}
        heightClass="h-[520px] lg:h-[68vh] min-h-[480px]"
        focusCoords={focusCoords}
        onSelectIncident={onSelectIncident}
      />

      {/* 6 Required Dashboard Information Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="text-left safeora-panel rounded-2xl p-5 hover:border-[#00D9FF]/40 transition-all group cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#CBD5E1]">{card.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-data text-[10px] text-[#64748B]">DEMO</span>
                  </div>
                  <div className={`mt-2 font-display text-2xl font-bold tabular-nums ${card.accent}`}>
                    {card.value}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#070B14] border border-white/[0.08] flex items-center justify-center text-[#00D9FF] group-hover:border-[#00D9FF]/40 transition-colors shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="mt-3 text-xs text-[#94A3B8] leading-relaxed">{card.explanation}</p>
            </button>
          );
        })}
      </div>
      {/* Plan-Aware Advanced AI Safety Analytics / Respectful FREE Upgrade Prompt */}
      {isPremium ? (
        <div className="safeora-panel-glow rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-data text-[#00D9FF]">
                <BarChart3 className="w-4 h-4" />
                <span>ADVANCED AI SAFETY ANALYTICS · PREMIUM ACTIVE — DEMO</span>
              </div>
              <h2 className="font-display text-lg font-bold text-[#F5F8FF] mt-1">
                Protection Readiness & Incident Insights
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('membership')}
              className="text-xs font-semibold text-[#00D9FF] hover:underline cursor-pointer"
            >
              Manage Membership
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4">
              <div className="text-xs text-[#94A3B8]">Human Verification Rate</div>
              <div className="mt-1.5 font-mono-data text-2xl font-bold text-[#00D6A0] tabular-nums">
                {mapData.incidents.length
                  ? `${Math.round((verifiedCount / mapData.incidents.length) * 100)}%`
                  : '0%'}
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                {verifiedCount} of {mapData.incidents.length} incidents verified by operators
              </p>
            </div>
            <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4">
              <div className="text-xs text-[#94A3B8]">Resolution Coverage</div>
              <div className="mt-1.5 font-mono-data text-2xl font-bold text-[#00D9FF] tabular-nums">
                {mapData.incidents.length
                  ? `${Math.round((resolvedCount / mapData.incidents.length) * 100)}%`
                  : '0%'}
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                {resolvedCount} resolved incidents recorded in extended history
              </p>
            </div>
            <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4">
              <div className="text-xs text-[#94A3B8]">Responder Readiness Ratio</div>
              <div className="mt-1.5 font-mono-data text-2xl font-bold text-[#3478FF] tabular-nums">
                {mapData.responders.length
                  ? `${availableResponders.length} / ${mapData.responders.length}`
                  : '0 / 0'}
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                Partner units available for active dispatch (demo)
              </p>
            </div>
          </div>

          {categoryBreakdown.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
              <div className="text-xs font-semibold text-[#CBD5E1]">Incident Category Breakdown</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {categoryBreakdown.slice(0, 4).map(([cat, count]) => {
                  const pct = Math.max(8, Math.round((count / Math.max(1, mapData.incidents.length)) * 100));
                  return (
                    <div key={cat} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#CBD5E1]">{cat}</span>
                        <span className="font-mono-data text-[#00D9FF] tabular-nums">{count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#070B14] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#00D9FF] to-[#3478FF]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-gradient-to-r from-[#111C2D] via-[#0E182B] to-[#0B1220] border border-[#3478FF]/45 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#3478FF]/18 border border-[#00D9FF]/35 flex items-center justify-center text-[#00D9FF] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-mono-data font-semibold text-[#00D9FF]">
                SAFEORA FREE ACTIVE · CORE PROTECTION ALWAYS INCLUDED
              </p>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F5F8FF] mt-0.5">
                Unlock Advanced AI Safety Analytics with SAFEORA PROTECT
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1 max-w-2xl">
                Emergency SOS, Live Safety Map, and incident reporting are always free. Upgrade once (PKR 1,000 lifetime — demo) for Advanced AI Safety Dashboard, Extended Incident History, unlimited Safe Circle contacts, and Premium Notifications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('membership')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            Upgrade to Premium
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crosshair,
  EyeOff,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { SafeoraLogo } from '../components/SafeoraLogo';
import { api } from '../lib/api';
import type { IncidentCategory, IncidentRecord, SafeCircleContact, UserProfile } from '../shared/types';

interface EmergencySosPageProps {
  user?: UserProfile | null;
  safeCircleContacts?: SafeCircleContact[];
  standalone?: boolean;
  onBack?: () => void;
  onRefreshAll?: () => Promise<void>;
}

const SOS_CATEGORIES: Array<{ id: IncidentCategory; label: string; hint: string }> = [
  { id: 'Medical', label: 'Medical Emergency', hint: 'Injury, sudden illness, or medical distress' },
  { id: 'Fire', label: 'Fire', hint: 'Active flames, smoke hazard, or gas leak' },
  { id: 'Accident', label: 'Road Accident', hint: 'Traffic collision or vehicle emergency' },
  { id: 'Personal Safety', label: 'Personal Safety', hint: 'Immediate threat or feeling unsafe' },
  { id: 'Theft Report', label: 'Theft or Robbery Report', hint: 'Report property theft or robbery' },
  { id: 'Other', label: 'Other Emergency', hint: 'Any urgent public safety situation' },
];

const LOCAL_EMERGENCY_NUMBERS = [
  { service: 'Police Emergency', number: '15', note: 'Pakistan · 911 / 112 International' },
  { service: 'Rescue & Trauma', number: '1122', note: 'Emergency Medical & Rescue' },
  { service: 'Ambulance Welfare', number: '115', note: 'Edhi / Ambulance Network' },
  { service: 'Fire Brigade', number: '16', note: 'Fire Suppression' },
];

export const EmergencySosPage: React.FC<EmergencySosPageProps> = ({
  user = null,
  safeCircleContacts = [],
  standalone = false,
  onBack,
  onRefreshAll,
}) => {
  const [category, setCategory] = useState<IncidentCategory>('Personal Safety');
  const [silentMode, setSilentMode] = useState(user?.silentSosDefault ?? false);
  const [shareLocation, setShareLocation] = useState(true);
  const [description, setDescription] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('GPS not requested yet (optional)');

  const [triggering, setTriggering] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSos, setActiveSos] = useState<{
    incident: IncidentRecord;
    notifiedContacts: Array<{ id: string; name: string; relationship: string }>;
    directEmergencyInstructions: string;
  } | null>(null);

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable on this device.');
      return;
    }
    setGpsStatus('Requesting GPS location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsStatus(`GPS Ready: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        setGpsStatus('GPS permission denied — SOS will still work using city district fallback.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleTriggerSos = async () => {
    setError(null);
    setTriggering(true);
    try {
      const res = await api.triggerSos({
        category,
        description:
          description.trim() || `Emergency SOS triggered under category: ${category}.`,
        silentMode,
        city: user?.city || 'Lahore',
        lat: coords?.lat,
        lng: coords?.lng,
        locationLabel: coords
          ? `GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
          : `${user?.city || 'Lahore'} District`,
        shareLocation,
        evidenceNote: evidenceNote.trim() || undefined,
      });
      setActiveSos({
        incident: res.incident,
        notifiedContacts: res.notifiedContacts,
        directEmergencyInstructions: res.directEmergencyInstructions,
      });
      if (onRefreshAll) await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to trigger SOS.');
    } finally {
      setTriggering(false);
    }
  };

  const handleResolveSos = async (nextStatus: 'Resolved' | 'Rejected / False Alarm') => {
    if (!activeSos) return;
    if (!user) {
      setActiveSos(null);
      return;
    }
    setResolving(true);
    try {
      const res = await api.updateIncidentStatus(activeSos.incident.id, {
        status: nextStatus,
        note: nextStatus === 'Resolved' ? 'User marked emergency resolved.' : 'User cancelled SOS alert.',
      });
      setActiveSos((prev) => (prev ? { ...prev, incident: res.incident } : null));
      if (onRefreshAll) await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update SOS status.');
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className={standalone ? 'min-h-screen bg-[#070B14] text-[#F5F8FF] py-8 px-5 sm:px-8' : 'space-y-6'}>
      <div className={standalone ? 'max-w-5xl mx-auto space-y-6' : 'space-y-6'}>
        {standalone && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <SafeoraLogo variant="full" />
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-[#F5F8FF] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            )}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-data text-[#FF6B84]">
              FREE EMERGENCY ACCESS · NO PAID MEMBERSHIP REQUIRED
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
              Emergency SOS Center
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
              Trigger a one-tap standard or discreet Silent SOS, log a tracked Incident ID, and alert your Safe Circle contacts.
            </p>
          </div>
        </div>

        {/* Honest Dispatch Disclaimer */}
        <div className="rounded-2xl bg-[#FF3155]/12 border border-[#FF3155]/40 p-4 flex items-start gap-3">
          <PhoneCall className="w-5 h-5 text-[#FF3155] shrink-0 mt-0.5" />
          <div className="text-xs text-[#F5F8FF] leading-relaxed">
            <strong>Important Real-Emergency Notice:</strong> This SAFEORA prototype operates in{' '}
            <strong>DEMO MODE</strong> and does <strong>NOT</strong> automatically dispatch real police, ambulance, or fire services. In a real emergency, call your local emergency number directly right away.
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FF3155]/15 border border-[#FF3155]/40 px-4 py-3 text-sm text-[#FF90A3]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: SOS Controls or Active Tracking */}
          <div className="lg:col-span-7 space-y-5">
            {activeSos ? (
              <div className="safeora-panel-glow rounded-2xl p-6 space-y-5 border-[#FF3155]/50">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-data font-bold text-[#FF3155]">
                      SOS INCIDENT LOGGED · DEMO WORKFLOW
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#F5F8FF] mt-1">
                      Incident ID: <span className="font-mono-data text-[#00D9FF]">{activeSos.incident.id}</span>
                    </h2>
                  </div>
                  <span
                    className={`font-mono-data text-xs font-semibold ${
                      activeSos.incident.status === 'Resolved'
                        ? 'text-[#00D6A0]'
                        : 'text-[#FF6B84]'
                    }`}
                  >
                    {activeSos.incident.status.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-3.5">
                    <div className="text-[#94A3B8]">Category & Mode</div>
                    <div className="mt-1 font-semibold text-[#F5F8FF]">
                      {activeSos.incident.category} · {activeSos.incident.silentMode ? 'Silent SOS' : 'Standard SOS'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-3.5">
                    <div className="text-[#94A3B8]">Recorded Location</div>
                    <div className="mt-1 font-semibold text-[#F5F8FF]">{activeSos.incident.locationLabel}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4 space-y-2 text-xs">
                  <div className="font-semibold text-[#CBD5E1]">Safe Circle Notification Status (Demo)</div>
                  {activeSos.notifiedContacts.length > 0 ? (
                    <p className="text-[#00D6A0]">
                      Demo alert logged for: {activeSos.notifiedContacts.map((c) => `${c.name} (${c.relationship})`).join(', ')}.
                    </p>
                  ) : (
                    <p className="text-[#94A3B8]">
                      No Safe Circle contacts were configured on this account. Add family contacts in Safe Circle for instant alerts.
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#FF3155]/10 border border-[#FF3155]/35 p-4 text-xs text-[#F5F8FF] leading-relaxed">
                  <strong className="block mb-1 text-[#FF6B84]">Next Steps — Contact Local Services Directly</strong>
                  {activeSos.directEmergencyInstructions}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {activeSos.incident.status !== 'Resolved' &&
                    activeSos.incident.status !== 'Rejected / False Alarm' && (
                      <>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleResolveSos('Resolved')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#00D6A0] text-[#070B14] hover:brightness-110 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Emergency Resolved
                        </button>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleResolveSos('Rejected / False Alarm')}
                          className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#111C2D] border border-white/[0.12] text-[#CBD5E1] hover:text-[#F5F8FF] cursor-pointer disabled:opacity-50"
                        >
                          Cancel / False Trigger
                        </button>
                      </>
                    )}
                  <button
                    type="button"
                    onClick={() => setActiveSos(null)}
                    className="text-xs font-semibold text-[#00D9FF] hover:underline ml-auto cursor-pointer"
                  >
                    Start Another SOS Report
                  </button>
                </div>
              </div>
            ) : (
              <div className="safeora-panel-glow rounded-2xl p-6 space-y-6">
                {/* Category Selection */}
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-2.5">
                    1. Select Emergency Category
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SOS_CATEGORIES.map((item) => {
                      const active = category === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setCategory(item.id)}
                          className={`text-left rounded-xl px-4 py-3 border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#FF3155]/15 border-[#FF3155] text-[#F5F8FF]'
                              : 'bg-[#070B14] border-white/[0.08] text-[#94A3B8] hover:border-white/[0.2]'
                          }`}
                        >
                          <div className="text-sm font-semibold text-[#F5F8FF]">{item.label}</div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">{item.hint}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Silent Mode + GPS + Location Sharing Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setSilentMode((v) => !v)}
                    className={`flex items-center justify-between rounded-xl px-4 py-3 border text-left cursor-pointer transition-colors ${
                      silentMode
                        ? 'bg-[#3478FF]/15 border-[#3478FF] text-[#F5F8FF]'
                        : 'bg-[#070B14] border-white/[0.08] text-[#94A3B8]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#F5F8FF] flex items-center gap-1.5">
                        <EyeOff className="w-3.5 h-3.5 text-[#00D9FF]" />
                        Silent SOS Mode
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">
                        {silentMode ? 'Enabled — discreet alert' : 'Off — standard alert'}
                      </div>
                    </div>
                    <span className="font-mono-data text-[11px] font-semibold text-[#00D9FF]">
                      {silentMode ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={requestGps}
                    className="flex items-center justify-between rounded-xl px-4 py-3 border bg-[#070B14] border-white/[0.08] hover:border-[#00D9FF]/45 text-left cursor-pointer transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-semibold text-[#F5F8FF] flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5 text-[#00D9FF]" />
                        Attach GPS Location
                      </div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate">{gpsStatus}</div>
                    </div>
                  </button>
                </div>

                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shareLocation}
                      onChange={(e) => setShareLocation(e.target.checked)}
                      className="accent-[#00D9FF]"
                    />
                    Include my location with this SOS incident & permitted Safe Circle contacts
                  </label>

                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                      Brief Situation Details (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what happened or where you need assistance…"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#FF3155]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                      Permitted Evidence Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={evidenceNote}
                      onChange={(e) => setEvidenceNote(e.target.value)}
                      placeholder="e.g. Landmark description, vehicle plate, or reference note"
                      className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                    />
                  </div>
                </div>

                {/* Prominent One-Tap SOS Button */}
                <button
                  type="button"
                  disabled={triggering}
                  onClick={handleTriggerSos}
                  className="w-full py-4 px-6 rounded-2xl font-display font-extrabold text-base tracking-wide bg-gradient-to-r from-[#FF3155] to-[#E11D48] text-white hover:brightness-110 transition-all shadow-[0_14px_38px_-10px_rgba(255,49,85,0.6)] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2.5"
                >
                  <AlertTriangle className="w-5 h-5" />
                  {triggering
                    ? 'Creating Emergency Incident…'
                    : silentMode
                      ? 'TRIGGER SILENT SOS NOW (FREE)'
                      : 'TRIGGER EMERGENCY SOS NOW (FREE)'}
                </button>
              </div>
            )}
          </div>

          {/* Right: Direct Local Emergency Directory + Safe Circle Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="safeora-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#FF3155]" />
                <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
                  Direct Local Emergency Numbers
                </h2>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Always call official responders directly when immediate physical intervention is needed.
              </p>

              <div className="space-y-2.5">
                {LOCAL_EMERGENCY_NUMBERS.map((item) => (
                  <div
                    key={item.service}
                    className="rounded-xl bg-[#070B14] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#F5F8FF]">{item.service}</div>
                      <div className="text-[11px] text-[#94A3B8]">{item.note}</div>
                    </div>
                    <a
                      href={`tel:${item.number}`}
                      className="px-3.5 py-1.5 rounded-lg font-mono-data text-sm font-bold bg-[#FF3155]/15 border border-[#FF3155]/35 text-[#FF6B84] hover:bg-[#FF3155]/25 transition-colors whitespace-nowrap"
                    >
                      {item.number}
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div className="safeora-panel rounded-2xl p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#F5F8FF]">
                Configured Safe Circle Recipients
              </h3>
              {safeCircleContacts.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  {user
                    ? 'You have not added any Safe Circle contacts yet. Add trusted family or neighbors in the Safe Circle tab.'
                    : 'Sign in to connect personal Safe Circle contacts for automatic SOS notifications.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {safeCircleContacts
                    .filter((c) => c.notifyOnSos)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between text-xs py-2 border-b border-white/[0.06] last:border-0"
                      >
                        <div>
                          <span className="font-semibold text-[#F5F8FF]">{c.name}</span>
                          <span className="text-[#94A3B8]"> · {c.relationship}</span>
                        </div>
                        <span className="font-mono-data text-[#00D6A0]">{c.phone}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

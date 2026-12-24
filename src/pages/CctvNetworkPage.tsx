import React, { useState } from 'react';
import {
  Camera,
  Lock,
  Plus,
  Power,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { api } from '../lib/api';
import { getCameraFeedImage } from '../lib/assets';
import type { CameraRecord, IncidentRecord, UserProfile } from '../shared/types';

interface CctvNetworkPageProps {
  user: UserProfile;
  cameras: CameraRecord[];
  incidents: IncidentRecord[];
  onRefreshAll: () => Promise<void>;
}

const CAMERA_TYPES: CameraRecord['type'][] = [
  'Street Corridor',
  'Commercial Plaza',
  'Residential Perimeter',
  'Traffic Intersection',
  'Community Entrance',
];

export const CctvNetworkPage: React.FC<CctvNetworkPageProps> = ({
  user,
  cameras,
  incidents,
  onRefreshAll,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [city, setCity] = useState(user.city || 'Lahore');
  const [type, setType] = useState<CameraRecord['type']>('Community Entrance');
  const [ownerName, setOwnerName] = useState(user.fullName);
  const [authorizationScope, setAuthorizationScope] =
    useState<CameraRecord['authorizationScope']>('Owner Authorized');
  const [isPublicSafeZone, setIsPublicSafeZone] = useState(false);
  const [streamReference, setStreamReference] = useState('');
  const [simulatedFeedKey, setSimulatedFeedKey] = useState<CameraRecord['simulatedFeedKey']>('entrance');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [expandedCameraId, setExpandedCameraId] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!consentConfirmed) {
      setError('You must confirm explicit camera ownership or written authorization before connecting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.registerCamera({
        name,
        locationLabel,
        city,
        type,
        ownerName,
        consentConfirmed,
        authorizationScope,
        isPublicSafeZone,
        streamReference: streamReference.trim() || undefined,
        simulatedFeedKey,
      });
      setFeedback(`Registered authorized camera "${res.camera.name}". Private stream credentials are protected server-side.`);
      setName('');
      setLocationLabel('');
      setStreamReference('');
      setConsentConfirmed(false);
      setShowForm(false);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register camera.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cam: CameraRecord) => {
    setBusyId(cam.id);
    setError(null);
    try {
      const next = cam.status === 'online' ? 'offline' : 'online';
      await api.updateCameraStatus(cam.id, next);
      setFeedback(`Camera "${cam.name}" is now ${next}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update camera status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (cam: CameraRecord) => {
    setBusyId(cam.id);
    setError(null);
    try {
      await api.revokeCamera(cam.id);
      setFeedback(`Access permanently revoked for "${cam.name}". Stream disconnected.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke camera access.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">AUTHORIZED CCTV NETWORK · SIMULATED DEMO FEEDS</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            Connected CCTV Camera Management
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            Register cameras you own or have explicit written authorization to connect. Stream credentials never appear in frontend code, and access can be revoked instantly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Registration Form' : 'Register Authorized Camera'}
        </button>
      </div>

      {/* Security & Honesty Notice */}
      <div className="safeora-panel rounded-xl px-4 py-3.5 flex items-start gap-3 text-xs text-[#CBD5E1]">
        <Lock className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#F5F8FF]">Privacy & Stream Security:</strong> Previews below are clearly labelled <strong className="text-[#F5F8FF]">SIMULATED DEMO FEEDS</strong> (no live external CCTV streams connected). Private residential cameras remain masked from public map views, and raw RTSP URLs/passwords are never returned to the browser.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FF3155]/12 border border-[#FF3155]/35 px-4 py-3 text-sm text-[#FF90A3]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-4 py-3 text-sm text-[#6EE7B7]">
          {feedback}
        </div>
      )}

      {/* Register Camera Form */}
      {showForm && (
        <form onSubmit={handleRegister} className="safeora-panel-glow rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#F5F8FF]">Register an Authorized Camera</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Camera Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Block D Gate Entrance Cam"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Location Description</label>
              <input
                type="text"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g. Gulberg Block D North Gate"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Camera Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CameraRecord['type'])}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {CAMERA_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {['Lahore', 'Karachi', 'Islamabad'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Owner / Organization Name</label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Authorization Scope</label>
              <select
                value={authorizationScope}
                onChange={(e) =>
                  setAuthorizationScope(e.target.value as CameraRecord['authorizationScope'])
                }
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                <option value="Owner Authorized">Owner Authorized (I own this camera)</option>
                <option value="Explicit Written Consent">Explicit Written Consent from Owner</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Backend Gateway Reference (Optional — Never Exposed in Frontend)
              </label>
              <input
                type="password"
                value={streamReference}
                onChange={(e) => setStreamReference(e.target.value)}
                placeholder="Optional encrypted relay reference"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Simulated Demo Feed Preview
              </label>
              <select
                value={simulatedFeedKey}
                onChange={(e) =>
                  setSimulatedFeedKey(e.target.value as CameraRecord['simulatedFeedKey'])
                }
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                <option value="entrance">Simulated Community Entrance View</option>
                <option value="traffic">Simulated Street Intersection View</option>
                <option value="plaza">Simulated Commercial Plaza View</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-white/[0.08]">
            <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublicSafeZone}
                onChange={(e) => setIsPublicSafeZone(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-[#070B14] accent-[#00D9FF]"
              />
              <span>
                Allow approximate camera marker on community Safe Zone map (leave unchecked to keep location strictly private to you & authorized operators).
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#F5F8FF] font-medium cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-[#070B14] accent-[#00D9FF]"
              />
              <span>
                I confirm that I own this camera or hold explicit legal authorization to connect it to SAFEORA, and I understand I can revoke access at any time.
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#F5F8FF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Registering…' : 'Confirm Consent & Register Camera'}
            </button>
          </div>
        </form>
      )}

      {/* Camera Grid */}
      {cameras.length === 0 ? (
        <div className="safeora-panel rounded-2xl p-10 text-center">
          <Camera className="w-8 h-8 text-[#00D9FF] mx-auto" />
          <h3 className="mt-3 font-display text-base font-bold text-[#F5F8FF]">No Authorized Cameras Yet</h3>
          <p className="mt-1 text-sm text-[#94A3B8]">Register a camera you own or have permission to connect.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {cameras.map((cam) => {
            const canManage = cam.ownerUserId === user.id || user.role === 'system_admin';
            const camIncidents = incidents.filter((i) => i.cameraId === cam.id);
            const isExpanded = expandedCameraId === cam.id;

            return (
              <div key={cam.id} className="safeora-panel rounded-2xl overflow-hidden flex flex-col">
                {/* Simulated Feed Preview */}
                <div className="relative aspect-video bg-[#070B14] border-b border-white/[0.08]">
                  <img
                    src={getCameraFeedImage(cam.simulatedFeedKey)}
                    alt={`Simulated CCTV view for ${cam.name}`}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${
                      cam.status === 'online' ? 'opacity-90' : 'opacity-25 grayscale'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/90 via-transparent to-[#070B14]/50" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono-data">
                    <span className="px-2 py-0.5 rounded bg-[#070B14]/80 text-[#00D9FF] border border-[#00D9FF]/30">
                      SIMULATED CCTV · DEMO
                    </span>
                    <span
                      className={`font-semibold ${
                        cam.status === 'online'
                          ? 'text-[#00D6A0]'
                          : cam.status === 'revoked'
                            ? 'text-[#FF3155]'
                            : 'text-[#94A3B8]'
                      }`}
                    >
                      {cam.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#F5F8FF]">{cam.name}</h3>
                      <p className="text-xs text-[#CBD5E1]">{cam.locationLabel}</p>
                    </div>
                    <span className="font-mono-data text-xs text-[#00D9FF] shrink-0">
                      Health {cam.healthScore}%
                    </span>
                  </div>
                </div>

                {/* Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#94A3B8] block">Owner</span>
                      <span className="text-[#F5F8FF] font-medium">{cam.ownerName}</span>
                    </div>
                    <div>
                      <span className="text-[#94A3B8] block">Authorization</span>
                      <span className="text-[#00D6A0] font-medium inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {cam.authorizationScope}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#94A3B8] block">Camera Type</span>
                      <span className="text-[#CBD5E1]">{cam.type}</span>
                    </div>
                    <div>
                      <span className="text-[#94A3B8] block">Privacy Mode</span>
                      <span className="text-[#CBD5E1]">
                        {cam.isPublicSafeZone ? 'Public Safe Zone' : 'Private (Owner & Operators)'}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono-data text-[#94A3B8] bg-[#070B14] border border-white/[0.06] rounded-lg px-3 py-2 truncate">
                    Gateway: {cam.maskedStreamRef}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setExpandedCameraId(isExpanded ? null : cam.id)}
                      className="text-xs font-semibold text-[#00D9FF] hover:underline cursor-pointer"
                    >
                      {isExpanded ? 'Hide Logs & History' : `Logs (${cam.activityLogs.length}) · Incidents (${camIncidents.length})`}
                    </button>

                    {canManage && cam.status !== 'revoked' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === cam.id}
                          onClick={() => handleToggleStatus(cam)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#111C2D] border border-white/[0.12] text-[#CBD5E1] hover:border-[#00D9FF]/45 hover:text-[#F5F8FF] cursor-pointer disabled:opacity-50"
                        >
                          <Power className="w-3.5 h-3.5" />
                          {cam.status === 'online' ? 'Set Offline' : 'Set Online'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === cam.id}
                          onClick={() => handleRevoke(cam)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF3155]/15 border border-[#FF3155]/35 text-[#FF6B84] hover:bg-[#FF3155]/25 cursor-pointer disabled:opacity-50"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                          Revoke Access
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Expanded Activity Logs & Incident History */}
                  {isExpanded && (
                    <div className="pt-3 border-t border-white/[0.08] space-y-3 text-xs">
                      <div>
                        <div className="font-semibold text-[#CBD5E1] mb-1.5">Camera Activity Logs</div>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto">
                          {cam.activityLogs.map((log) => (
                            <div key={log.id} className="flex items-center justify-between gap-2 text-[#94A3B8]">
                              <span>{log.action}</span>
                              <span className="font-mono-data text-[10px] shrink-0">
                                {new Date(log.timestamp).toLocaleTimeString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="font-semibold text-[#CBD5E1] mb-1.5">Linked Incident History</div>
                        {camIncidents.length === 0 ? (
                          <p className="text-[#64748B]">No incidents linked to this camera.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {camIncidents.map((inc) => (
                              <div key={inc.id} className="flex items-center justify-between gap-2 text-[#CBD5E1]">
                                <span className="truncate">{inc.id} · {inc.title}</span>
                                <span className="font-mono-data text-[10px] text-[#00D9FF] shrink-0">{inc.status}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

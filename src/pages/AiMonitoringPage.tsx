import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { getCameraFeedImage } from '../lib/assets';
import type {
  CameraRecord,
  IncidentRecord,
  ResponderRecord,
  UserProfile,
} from '../shared/types';

interface AiMonitoringPageProps {
  user: UserProfile;
  cameras: CameraRecord[];
  incidents: IncidentRecord[];
  responders: ResponderRecord[];
  onRefreshAll: () => Promise<void>;
  onSelectIncident: (incident: IncidentRecord) => void;
}

const DETECTION_TYPES = [
  { id: 'Fire', label: 'Possible Fire or Smoke' },
  { id: 'Accident', label: 'Possible Road Accident' },
  { id: 'Medical', label: 'Possible Fall or Apparent Distress' },
  { id: 'Property Safety', label: 'Possible Property Intrusion' },
];

export const AiMonitoringPage: React.FC<AiMonitoringPageProps> = ({
  user,
  cameras,
  incidents,
  responders,
  onRefreshAll,
  onSelectIncident,
}) => {
  const activeCameras = cameras.filter((c) => c.status === 'online');
  const [selectedCameraId, setSelectedCameraId] = useState(activeCameras[0]?.id || cameras[0]?.id || '');
  const [eventType, setEventType] = useState('Fire');
  const [triggering, setTriggering] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [operatorNotes, setOperatorNotes] = useState<Record<string, string>>({});
  const [selectedResponders, setSelectedResponders] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const canVerify = ['responder', 'org_admin', 'system_admin'].includes(user.role);
  const aiIncidents = incidents.filter((i) => i.isAiPossibleIncident || i.status === 'New' || i.status === 'Under Review');
  const availableResponders = responders.filter((r) => r.status === 'Available');

  const handleSimulateDetection = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!selectedCameraId) {
      setError('Select an online authorized camera first.');
      return;
    }
    setTriggering(true);
    try {
      const res = await api.triggerAiDemoDetection({
        cameraId: selectedCameraId,
        eventType,
      });
      setFeedback(
        res.deduplicated
          ? res.message || 'Duplicate AI event prevented; showing active record.'
          : `Demo AI possible incident created (${res.incident.id}) and routed to human verification queue.`,
      );
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run AI demo detection.');
    } finally {
      setTriggering(false);
    }
  };

  const handleVerifyDecision = async (incidentId: string, decision: 'confirm' | 'unverified' | 'reject') => {
    setBusyId(incidentId);
    setError(null);
    setFeedback(null);
    try {
      await api.verifyIncident(incidentId, {
        decision,
        note: operatorNotes[incidentId] || undefined,
      });
      setFeedback(`Incident ${incidentId} updated (${decision}).`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignResponder = async (incidentId: string) => {
    const respId = selectedResponders[incidentId] || availableResponders[0]?.id;
    if (!respId) {
      setError('No available demo responder selected.');
      return;
    }
    setBusyId(incidentId);
    setError(null);
    try {
      const res = await api.assignResponder(incidentId, respId);
      setFeedback(`Assigned demo responder ${res.responder.name} to ${incidentId}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign responder.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Explainer */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">AI PROTECTION NETWORK · DEMO MODE</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            AI Safety Monitoring & Human Verification
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            AI analyzes authorized feeds to flag possible safety risks. Every AI alert is described as a{' '}
            <strong className="text-[#F5F8FF]">POSSIBLE INCIDENT</strong> and reviewed by a human operator before response coordination.
          </p>
        </div>
        <div className="text-xs text-[#94A3B8] font-mono-data">
          DETECT → VERIFY → ALERT → RESPOND → PROTECT
        </div>
      </div>

      {/* Ethical AI Safeguard Notice */}
      <div className="safeora-panel rounded-xl px-4 py-3.5 flex items-start gap-3 text-xs text-[#CBD5E1]">
        <ShieldAlert className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#F5F8FF]">Ethical AI Safeguard:</strong> SAFEORA AI detects possible physical safety hazards (smoke, road accidents, falls, perimeter anomalies) only. It never identifies individuals as criminals or infers guilt, identity, or personal traits.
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

      {/* Demo AI Detection Trigger Panel */}
      <div className="safeora-panel-glow rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#00D9FF]" />
            <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
              Simulate AI Possible Incident Detection (Demo)
            </h2>
          </div>
          <span className="font-mono-data text-xs text-[#94A3B8]">Deduplication active</span>
        </div>

        <form onSubmit={handleSimulateDetection} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Authorized Camera Source
            </label>
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
            >
              {activeCameras.length === 0 && <option value="">No online cameras available</option>}
              {activeCameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name} ({cam.city})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Possible Safety Event Type
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
            >
              {DETECTION_TYPES.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={triggering || activeCameras.length === 0}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {triggering ? 'Analyzing…' : 'Generate Demo Alert'}
            </button>
          </div>
        </form>
      </div>

      {/* Human Verification Queue */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F5F8FF]">
              Human Verification Queue
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {canVerify
                ? 'You are signed in with operator privileges and can verify, reject false alarms, or assign demo responders.'
                : 'Operator verification buttons are restricted to authorized Responders, Organization Admins, and System Admins (switch demo role from Profile or Sign Out to test operator controls).'}
            </p>
          </div>
          <span className="font-mono-data text-xs text-[#94A3B8]">
            {aiIncidents.length} item(s) in monitoring queue
          </span>
        </div>

        {aiIncidents.length === 0 ? (
          <div className="safeora-panel rounded-2xl p-8 text-center">
            <Eye className="w-8 h-8 text-[#00D9FF] mx-auto" />
            <h3 className="mt-3 font-display text-base font-bold text-[#F5F8FF]">
              No Pending Possible Incidents
            </h3>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Use the demo detector above to generate a simulated possible incident and walk through human verification.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {aiIncidents.map((inc) => {
              const linkedCam = cameras.find((c) => c.id === inc.cameraId);
              return (
                <div key={inc.id} className="safeora-panel rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Evidence Frame */}
                  <div className="lg:col-span-4">
                    <div className="relative rounded-xl overflow-hidden border border-white/[0.08] bg-[#070B14] aspect-video">
                      <img
                        src={getCameraFeedImage(linkedCam?.simulatedFeedKey || 'traffic')}
                        alt={`Simulated camera frame for ${inc.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/85 via-transparent to-[#070B14]/40" />
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono-data text-[#F5F8FF]">
                        <span>SIMULATED EVIDENCE · DEMO</span>
                        {inc.confidence !== undefined && (
                          <span className="text-[#00D9FF]">CONF {inc.confidence}%</span>
                        )}
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[11px] text-[#CBD5E1] truncate">
                        {inc.cameraName || inc.source}
                      </div>
                    </div>
                  </div>

                  {/* Details & Verification Controls */}
                  <div className="lg:col-span-8 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                        <div className="flex flex-wrap items-center gap-2 font-mono-data">
                          <span className="text-[#00D9FF] font-semibold">{inc.id}</span>
                          <span>·</span>
                          <span>{inc.isAiPossibleIncident ? 'POSSIBLE INCIDENT' : inc.source}</span>
                          <span>·</span>
                          <span>{inc.category}</span>
                        </div>
                        <span
                          className={`font-semibold ${
                            inc.verificationStatus === 'Verified by Operator'
                              ? 'text-[#00D6A0]'
                              : inc.verificationStatus === 'Rejected / False Alarm'
                                ? 'text-[#94A3B8]'
                                : 'text-[#FF6B84]'
                          }`}
                        >
                          {inc.verificationStatus}
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold text-[#F5F8FF]">{inc.title}</h3>
                      <p className="mt-1 text-sm text-[#CBD5E1] leading-relaxed">{inc.description}</p>
                      <p className="mt-2 text-xs text-[#94A3B8]">
                        Location: {inc.locationLabel} · Logged {new Date(inc.createdAt).toLocaleTimeString()} · Status: {inc.status}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] space-y-3">
                      {canVerify ? (
                        <>
                          <input
                            type="text"
                            value={operatorNotes[inc.id] || ''}
                            onChange={(e) =>
                              setOperatorNotes((prev) => ({ ...prev, [inc.id]: e.target.value }))
                            }
                            placeholder="Add operator verification note (logged in audit timeline)…"
                            className="w-full rounded-xl bg-[#070B14] border border-white/[0.1] px-3.5 py-2 text-xs text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                          />

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === inc.id}
                              onClick={() => handleVerifyDecision(inc.id, 'confirm')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#00D6A0]/15 border border-[#00D6A0]/40 text-[#00D6A0] hover:bg-[#00D6A0]/25 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirm Incident
                            </button>

                            <button
                              type="button"
                              disabled={busyId === inc.id}
                              onClick={() => handleVerifyDecision(inc.id, 'unverified')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#3478FF]/15 border border-[#3478FF]/40 text-[#93C5FD] hover:bg-[#3478FF]/25 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <AlertCircle className="w-3.5 h-3.5" />
                              Mark Unverified
                            </button>

                            <button
                              type="button"
                              disabled={busyId === inc.id}
                              onClick={() => handleVerifyDecision(inc.id, 'reject')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#FF3155]/15 border border-[#FF3155]/35 text-[#FF6B84] hover:bg-[#FF3155]/25 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject False Alarm
                            </button>

                            {inc.verificationStatus === 'Verified by Operator' && availableResponders.length > 0 && (
                              <div className="flex items-center gap-2 ml-auto">
                                <select
                                  value={selectedResponders[inc.id] || availableResponders[0].id}
                                  onChange={(e) =>
                                    setSelectedResponders((prev) => ({
                                      ...prev,
                                      [inc.id]: e.target.value,
                                    }))
                                  }
                                  className="rounded-lg bg-[#070B14] border border-white/[0.12] px-2.5 py-1.5 text-xs text-[#F5F8FF]"
                                >
                                  {availableResponders.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name} ({r.organizationType})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={busyId === inc.id}
                                  onClick={() => handleAssignResponder(inc.id)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#00D9FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  Assign Team (Demo)
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                          <span>Verification actions require an authorized operator role.</span>
                          <button
                            type="button"
                            onClick={() => onSelectIncident(inc)}
                            className="text-[#00D9FF] font-semibold hover:underline cursor-pointer"
                          >
                            View Full Timeline
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

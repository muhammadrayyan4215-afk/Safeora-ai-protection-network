import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  IncidentCategory,
  IncidentPriority,
  IncidentRecord,
  IncidentStatus,
  ResponderRecord,
  UserProfile,
} from '../shared/types';

interface IncidentsPageProps {
  user: UserProfile;
  incidents: IncidentRecord[];
  responders: ResponderRecord[];
  initialSelectedId?: string | null;
  onRefreshAll: () => Promise<void>;
  onNavigateMembership?: () => void;
}

const CATEGORIES: IncidentCategory[] = [
  'Fire',
  'Accident',
  'Medical',
  'Theft Report',
  'Personal Safety',
  'Property Safety',
  'Other',
];

const STATUSES: IncidentStatus[] = [
  'New',
  'Under Review',
  'Verified',
  'Assigned',
  'Responding',
  'Resolved',
  'Rejected / False Alarm',
];

export const IncidentsPage: React.FC<IncidentsPageProps> = ({
  user,
  incidents,
  responders,
  initialSelectedId = null,
  onRefreshAll,
  onNavigateMembership,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | IncidentStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | IncidentCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId || incidents[0]?.id || null,
  );

  // Create incident form
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('Personal Safety');
  const [priority, setPriority] = useState<IncidentPriority>('Medium');
  const [locationLabel, setLocationLabel] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');

  // Detail actions
  const [noteInput, setNoteInput] = useState('');
  const [assignResponderId, setAssignResponderId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isOperator = ['responder', 'org_admin', 'system_admin'].includes(user.role);
  const isPremium = user.membership.status === 'ACTIVE_PREMIUM_DEMO' || isOperator;

  const filteredAll = useMemo(() => {
    return incidents.filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && inc.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          inc.id.toLowerCase().includes(q) ||
          inc.title.toLowerCase().includes(q) ||
          inc.locationLabel.toLowerCase().includes(q) ||
          inc.category.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [incidents, statusFilter, categoryFilter, search]);

  const FREE_HISTORY_LIMIT = 5;
  const filtered = isPremium ? filteredAll : filteredAll.slice(0, FREE_HISTORY_LIMIT);
  const hiddenCount = Math.max(0, filteredAll.length - filtered.length);

  const selectedIncident =
    filtered.find((i) => i.id === selectedId) || filtered[0] || incidents[0] || null;

  const availableResponders = responders.filter((r) => r.status === 'Available');

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.createIncident({
        title,
        description,
        category,
        priority,
        city: user.city,
        locationLabel: locationLabel || `${user.city} Sector`,
        evidenceRef: evidenceRef || undefined,
      });
      setTitle('');
      setDescription('');
      setLocationLabel('');
      setEvidenceRef('');
      setShowCreate(false);
      setSelectedId(res.incident.id);
      setFeedback(`Community safety report created (${res.incident.id}).`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit safety report.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (inc: IncidentRecord, nextStatus: IncidentStatus) => {
    setBusy(true);
    setError(null);
    try {
      await api.updateIncidentStatus(inc.id, { status: nextStatus });
      setFeedback(`Incident ${inc.id} status updated to ${nextStatus}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (inc: IncidentRecord, decision: 'confirm' | 'reject') => {
    setBusy(true);
    setError(null);
    try {
      await api.verifyIncident(inc.id, { decision });
      setFeedback(`Incident ${inc.id} ${decision === 'confirm' ? 'verified' : 'marked false alarm'}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (inc: IncidentRecord) => {
    const respId = assignResponderId || availableResponders[0]?.id;
    if (!respId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.assignResponder(inc.id, respId);
      setFeedback(`Assigned ${res.responder.name} (demo) to ${inc.id}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident || !noteInput.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.addIncidentNote(selectedIncident.id, noteInput.trim());
      setNoteInput('');
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add note.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">INCIDENT MANAGEMENT CENTER · DEMO DATA</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            Incidents & Visual Timelines
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            Track community safety reports, SOS logs, and AI possible incidents from initial detection through verification, response, and resolution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showCreate ? 'Close Report Form' : 'Report Safety Incident'}
        </button>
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

      {/* Submit Community Safety Report */}
      {showCreate && (
        <form onSubmit={handleCreateReport} className="safeora-panel-glow rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#F5F8FF]">Submit Community Safety Report</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Incident Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Blocked intersection after minor collision"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as IncidentPriority)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {(['Critical', 'High', 'Medium', 'Low'] as IncidentPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Location / Landmark</label>
              <input
                type="text"
                required
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                placeholder="e.g. Canal Road Underpass, Lahore"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Evidence Reference (Optional)</label>
              <input
                type="text"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                placeholder="Optional photo reference or landmark ID"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Details</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide clear, factual observations to assist operator review…"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold text-[#94A3B8] hover:text-[#F5F8FF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Submitting…' : 'Submit Incident Report'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="safeora-panel rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Incident ID, title, or location…"
            className="w-full rounded-lg bg-[#070B14] border border-white/[0.1] pl-9 pr-3 py-2 text-xs text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | IncidentCategory)}
          className="rounded-lg bg-[#070B14] border border-white/[0.1] px-3 py-2 text-xs text-[#F5F8FF]"
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | IncidentStatus)}
          className="rounded-lg bg-[#070B14] border border-white/[0.1] px-3 py-2 text-xs text-[#F5F8FF]"
        >
          <option value="ALL">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="safeora-panel rounded-2xl p-8 text-center">
              <FileText className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <p className="mt-2 text-sm text-[#94A3B8]">No incidents match your current filters.</p>
            </div>
          ) : (
            filtered.map((inc) => {
              const active = selectedIncident?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedId(inc.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#111C2D] border-[#00D9FF]/55 shadow-[0_0_24px_-12px_rgba(0,217,255,0.4)]'
                      : 'bg-[#0B1220]/90 border-white/[0.08] hover:border-white/[0.2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-data">
                    <span className="text-[#00D9FF] font-semibold">{inc.id}</span>
                    <span
                      className={`font-semibold ${
                        inc.status === 'Resolved'
                          ? 'text-[#00D6A0]'
                          : inc.status === 'Rejected / False Alarm'
                            ? 'text-[#94A3B8]'
                            : 'text-[#FF6B84]'
                      }`}
                    >
                      {inc.status}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-sm font-bold text-[#F5F8FF] line-clamp-2">
                    {inc.title}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
                    <span>{inc.category}</span>
                    <span>·</span>
                    <span>{inc.priority}</span>
                    <span>·</span>
                    <span className="truncate max-w-[160px]">{inc.locationLabel}</span>
                  </div>
                </button>
              );
            })
          )}

          {!isPremium && hiddenCount > 0 && (
            <div className="rounded-2xl bg-[#111C2D] border border-[#3478FF]/45 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono-data text-[#00D9FF]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>BASIC INCIDENT HISTORY (LAST {FREE_HISTORY_LIMIT})</span>
              </div>
              <p className="text-xs text-[#CBD5E1]">
                {hiddenCount} older incident{hiddenCount === 1 ? '' : 's'} archived. Reporting new incidents is always free—upgrade to SAFEORA PROTECT for Extended Incident History.
              </p>
              {onNavigateMembership && (
                <button
                  type="button"
                  onClick={onNavigateMembership}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer"
                >
                  Upgrade for Full History
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Detail & Visual Timeline */}
        <div className="lg:col-span-7">
          {selectedIncident ? (
            <div className="safeora-panel-glow rounded-2xl p-6 space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data">
                  <span className="text-[#00D9FF] font-semibold">
                    {selectedIncident.id} · {selectedIncident.source}
                  </span>
                  <span className="text-[#94A3B8]">
                    {new Date(selectedIncident.createdAt).toLocaleString()}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-[#F5F8FF]">
                  {selectedIncident.title}
                </h2>
                <p className="mt-2 text-sm text-[#CBD5E1] leading-relaxed">
                  {selectedIncident.description}
                </p>
              </div>

              {/* Structured Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-4 border-t border-white/[0.08]">
                <div>
                  <span className="text-[#94A3B8] block">Status</span>
                  <span className="text-[#F5F8FF] font-semibold">{selectedIncident.status}</span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block">Verification</span>
                  <span className="text-[#00D9FF] font-semibold">
                    {selectedIncident.verificationStatus}
                  </span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block">Priority & Category</span>
                  <span className="text-[#F5F8FF]">
                    {selectedIncident.priority} · {selectedIncident.category}
                  </span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block">Location</span>
                  <span className="text-[#CBD5E1]">{selectedIncident.locationLabel}</span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block">Assigned Responder</span>
                  <span className="text-[#00D6A0]">
                    {selectedIncident.assignedResponderName || 'Unassigned'}
                  </span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block">Evidence Reference</span>
                  <span className="font-mono-data text-[#CBD5E1]">
                    {selectedIncident.evidenceRef || 'None attached'}
                  </span>
                </div>
              </div>

              {/* Operator Controls */}
              {isOperator && (
                <div className="rounded-xl bg-[#070B14] border border-white/[0.08] p-4 space-y-3">
                  <div className="text-xs font-semibold text-[#00D9FF]">
                    Authorized Operator Actions (Demo Workflow)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedIncident.verificationStatus !== 'Verified by Operator' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerify(selectedIncident, 'confirm')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00D6A0]/15 border border-[#00D6A0]/40 text-[#00D6A0] hover:bg-[#00D6A0]/25 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verify Incident
                      </button>
                    )}

                    {selectedIncident.status !== 'Responding' && selectedIncident.status !== 'Resolved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange(selectedIncident, 'Responding')}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#3478FF]/15 border border-[#3478FF]/40 text-[#93C5FD] hover:bg-[#3478FF]/25 cursor-pointer"
                      >
                        Mark Responding
                      </button>
                    )}

                    {selectedIncident.status !== 'Resolved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStatusChange(selectedIncident, 'Resolved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00D6A0] text-[#070B14] hover:brightness-110 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Resolved
                      </button>
                    )}

                    {selectedIncident.status !== 'Rejected / False Alarm' &&
                      selectedIncident.status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerify(selectedIncident, 'reject')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF3155]/15 border border-[#FF3155]/35 text-[#FF6B84] hover:bg-[#FF3155]/25 cursor-pointer"
                        >
                          Reject False Alarm
                        </button>
                      )}
                  </div>

                  {availableResponders.length > 0 && selectedIncident.status !== 'Resolved' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                      <select
                        value={assignResponderId || availableResponders[0].id}
                        onChange={(e) => setAssignResponderId(e.target.value)}
                        className="flex-1 min-w-[180px] rounded-lg bg-[#111C2D] border border-white/[0.12] px-3 py-1.5 text-xs text-[#F5F8FF]"
                      >
                        {availableResponders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} — {r.organizationName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAssign(selectedIncident)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#00D9FF] text-[#070B14] hover:brightness-110 cursor-pointer whitespace-nowrap"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Assign Responder (Demo)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Clear Visual Timeline */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
                  <Clock className="w-4 h-4 text-[#00D9FF]" />
                  Incident Response Timeline
                </div>

                <ol className="relative space-y-4 pl-6 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-white/[0.12]">
                  {selectedIncident.timeline.map((step) => (
                    <li key={step.id} className="relative">
                      <span
                        className={`absolute -left-6 top-1 w-3.5 h-3.5 rounded-full border-2 border-[#070B14] ${
                          step.stage === 'PROTECT'
                            ? 'bg-[#00D6A0]'
                            : step.stage === 'DETECT'
                              ? 'bg-[#FF3155]'
                              : 'bg-[#00D9FF]'
                        }`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono-data font-semibold text-[#00D9FF]">{step.stage}</span>
                        <span className="font-mono-data text-[11px] text-[#64748B]">
                          {new Date(step.timestamp).toLocaleTimeString()} · {step.actor}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#F5F8FF] mt-0.5">{step.title}</div>
                      <p className="text-xs text-[#94A3B8] mt-0.5">{step.description}</p>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Incident Notes */}
              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <div className="text-xs font-semibold text-[#CBD5E1]">
                  Notes & Updates ({selectedIncident.notes.length})
                </div>
                {selectedIncident.notes.length > 0 && (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedIncident.notes.map((n) => (
                      <div key={n.id} className="rounded-xl bg-[#070B14] border border-white/[0.06] px-3.5 py-2.5 text-xs">
                        <div className="flex items-center justify-between text-[#94A3B8]">
                          <span className="font-semibold text-[#CBD5E1]">
                            {n.author} · {n.authorRole}
                          </span>
                          <span className="font-mono-data text-[10px]">
                            {new Date(n.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="mt-1 text-[#CBD5E1]">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add a timestamped update or field note…"
                    className="flex-1 rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2 text-xs text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
                  />
                  <button
                    type="submit"
                    disabled={busy || !noteInput.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#111C2D] border border-[#00D9FF]/40 text-[#00D9FF] hover:bg-[#00D9FF]/10 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Post
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="safeora-panel rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
              Select an incident to inspect its verification details and visual timeline.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

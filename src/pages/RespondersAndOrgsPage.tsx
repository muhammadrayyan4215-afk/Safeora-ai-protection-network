import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Info,
  Plus,
  Shield,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  IncidentRecord,
  OrganizationRecord,
  OrganizationType,
  ResponderRecord,
  ResponderStatus,
  UserProfile,
} from '../shared/types';

interface RespondersAndOrgsPageProps {
  mode: 'responders' | 'organizations';
  user: UserProfile;
  responders: ResponderRecord[];
  organizations: OrganizationRecord[];
  incidents: IncidentRecord[];
  onRefreshAll: () => Promise<void>;
}

const ORG_TYPES: OrganizationType[] = [
  'Police',
  'Ambulance',
  'Fire Department',
  'Rescue Services',
  'Help Foundation',
  'Community Safety Team',
];

const RESPONDER_STATUSES: ResponderStatus[] = ['Available', 'En Route', 'On Scene', 'Busy'];

export const RespondersAndOrgsPage: React.FC<RespondersAndOrgsPageProps> = ({
  mode,
  user,
  responders,
  organizations,
  incidents,
  onRefreshAll,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Organization form
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState<OrganizationType>('Help Foundation');
  const [orgCity, setOrgCity] = useState(user.city || 'Lahore');
  const [orgAddress, setOrgAddress] = useState('');
  const [orgPhone, setOrgPhone] = useState('');

  // Responder form
  const [respName, setRespName] = useState('');
  const [respOrgId, setRespOrgId] = useState(organizations[0]?.id || '');
  const [respRoleTitle, setRespRoleTitle] = useState('Rapid Response Officer');
  const [respBadge, setRespBadge] = useState('');

  const canManageOps = ['responder', 'org_admin', 'system_admin'].includes(user.role);
  const canManageAdmin = ['org_admin', 'system_admin'].includes(user.role);

  const handleRegisterOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.registerOrganization({
        name: orgName,
        type: orgType,
        city: orgCity,
        address: orgAddress,
        contactNumber: orgPhone,
      });
      setOrgName('');
      setOrgAddress('');
      setOrgPhone('');
      setShowForm(false);
      setFeedback(`Registered partner organization "${res.organization.name}" (Demo).`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register organization.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddResponder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.addResponder({
        name: respName,
        organizationId: respOrgId || organizations[0]?.id || '',
        roleTitle: respRoleTitle,
        badgeCode: respBadge || `UNIT-${Math.floor(100 + Math.random() * 900)}`,
      });
      setRespName('');
      setRespBadge('');
      setShowForm(false);
      setFeedback(`Added responder "${res.responder.name}" to demo roster.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add responder.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateResponderStatus = async (responderId: string, status: ResponderStatus) => {
    setError(null);
    try {
      await api.updateResponderStatus(responderId, status);
      setFeedback(`Responder status updated to ${status} (Demo).`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleVerifyOrg = async (
    orgId: string,
    verificationStatus: OrganizationRecord['verificationStatus'],
  ) => {
    setError(null);
    try {
      await api.verifyOrganization(orgId, verificationStatus);
      setFeedback(`Organization verification set to ${verificationStatus}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update organization status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">
            POLICE, RESCUE & HELP FOUNDATION NETWORK · DEMO WORKFLOW
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            {mode === 'responders'
              ? 'Authorized Responders & Dispatch Readiness'
              : 'Partner Organizations & Foundations'}
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            {mode === 'responders'
              ? 'Monitor responder availability, active demo assignments, and coordination timelines.'
              : 'Register and verify Police, Ambulance, Fire Department, Rescue Services, Help Foundations, and Community Safety Teams.'}
          </p>
        </div>

        {(mode === 'organizations' || canManageAdmin) && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showForm
              ? 'Close Form'
              : mode === 'organizations'
                ? 'Register Organization'
                : 'Add Demo Responder'}
          </button>
        )}
      </div>

      <div className="safeora-panel rounded-xl px-4 py-3.5 flex items-start gap-3 text-xs text-[#CBD5E1]">
        <Info className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#F5F8FF]">Demo Dispatch Notice:</strong> Real police, fire, or ambulance dispatch requires official agency agreements and certified integrations. All responder units and dispatch actions shown here are simulated for demonstration.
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

      {/* Forms */}
      {showForm && mode === 'organizations' && (
        <form onSubmit={handleRegisterOrg} className="safeora-panel-glow rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#F5F8FF]">Register Partner Organization</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Organization Name</label>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. City Citizen Welfare Rescue"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Organization Type</label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as OrganizationType)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {ORG_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">City</label>
              <select
                value={orgCity}
                onChange={(e) => setOrgCity(e.target.value)}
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
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Official Contact Line</label>
              <input
                type="text"
                required
                value={orgPhone}
                onChange={(e) => setOrgPhone(e.target.value)}
                placeholder="e.g. +92 42 555 0192"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Station / Headquarters Address</label>
              <input
                type="text"
                required
                value={orgAddress}
                onChange={(e) => setOrgAddress(e.target.value)}
                placeholder="Street, Sector, District"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-xs text-[#94A3B8] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] cursor-pointer"
            >
              {busy ? 'Registering…' : 'Submit Registration'}
            </button>
          </div>
        </form>
      )}

      {showForm && mode === 'responders' && canManageAdmin && (
        <form onSubmit={handleAddResponder} className="safeora-panel-glow rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#F5F8FF]">Add Demo Responder Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Responder / Unit Name</label>
              <input
                type="text"
                required
                value={respName}
                onChange={(e) => setRespName(e.target.value)}
                placeholder="e.g. Squad Bravo-2"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Organization</label>
              <select
                value={respOrgId || organizations[0]?.id || ''}
                onChange={(e) => setRespOrgId(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Role / Unit Type</label>
              <input
                type="text"
                required
                value={respRoleTitle}
                onChange={(e) => setRespRoleTitle(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Badge / Unit Code</label>
              <input
                type="text"
                value={respBadge}
                onChange={(e) => setRespBadge(e.target.value)}
                placeholder="e.g. RSC-410"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm font-mono-data text-[#F5F8FF]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-xs text-[#94A3B8] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] cursor-pointer"
            >
              {busy ? 'Saving…' : 'Add Responder'}
            </button>
          </div>
        </form>
      )}

      {/* List View */}
      {mode === 'responders' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {responders.map((r) => {
            const activeInc = r.activeIncidentId
              ? incidents.find((i) => i.id === r.activeIncidentId)
              : null;
            return (
              <div key={r.id} className="safeora-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono-data">
                    <span className="text-[#00D9FF]">{r.badgeCode} · DEMO</span>
                    <span
                      className={`font-semibold ${
                        r.status === 'Available'
                          ? 'text-[#00D6A0]'
                          : r.status === 'On Scene'
                            ? 'text-[#FF6B84]'
                            : 'text-[#93C5FD]'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#070B14] border border-white/[0.08] flex items-center justify-center text-[#00D9FF] shrink-0">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#F5F8FF]">{r.name}</h3>
                      <p className="text-xs text-[#CBD5E1]">{r.organizationName}</p>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5">
                        {r.organizationType} · {r.roleTitle} · {r.city}
                      </p>
                    </div>
                  </div>

                  {activeInc && (
                    <div className="mt-4 rounded-xl bg-[#070B14] border border-[#00D9FF]/25 p-3 text-xs">
                      <div className="font-mono-data text-[10px] text-[#00D9FF]">
                        ASSIGNED INCIDENT · {activeInc.id}
                      </div>
                      <div className="text-[#F5F8FF] font-semibold mt-0.5 truncate">{activeInc.title}</div>
                      <div className="text-[#94A3B8] mt-0.5 truncate">{activeInc.locationLabel}</div>
                    </div>
                  )}
                </div>

                {canManageOps && (
                  <div className="pt-3 border-t border-white/[0.08]">
                    <div className="text-[11px] text-[#94A3B8] mb-2">Update Demo Status</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {RESPONDER_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleUpdateResponderStatus(r.id, st)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            r.status === st
                              ? 'bg-[#00D9FF]/15 border-[#00D9FF]/50 text-[#00D9FF]'
                              : 'bg-[#070B14] border-white/[0.08] text-[#94A3B8] hover:text-[#F5F8FF]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {organizations.map((org) => {
            const unitCount = responders.filter((r) => r.organizationId === org.id).length;
            return (
              <div key={org.id} className="safeora-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-data text-[#00D9FF]">{org.type} · {org.city}</span>
                    <span
                      className={`font-semibold ${
                        org.verificationStatus === 'Verified Partner (Demo)'
                          ? 'text-[#00D6A0]'
                          : org.verificationStatus === 'Suspended'
                            ? 'text-[#FF3155]'
                            : 'text-[#93C5FD]'
                      }`}
                    >
                      {org.verificationStatus}
                    </span>
                  </div>

                  <div className="mt-3 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#070B14] border border-white/[0.08] flex items-center justify-center text-[#00D9FF] shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#F5F8FF]">{org.name}</h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">{org.address}</p>
                      <p className="text-xs font-mono-data text-[#CBD5E1] mt-1">
                        Contact: {org.contactNumber} · {unitCount} responder unit(s)
                      </p>
                    </div>
                  </div>
                </div>

                {canManageAdmin && (
                  <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                    {org.verificationStatus !== 'Verified Partner (Demo)' && (
                      <button
                        type="button"
                        onClick={() => handleVerifyOrg(org.id, 'Verified Partner (Demo)')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00D6A0]/15 border border-[#00D6A0]/40 text-[#00D6A0] hover:bg-[#00D6A0]/25 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify Partner (Demo)
                      </button>
                    )}
                    {org.verificationStatus !== 'Suspended' && (
                      <button
                        type="button"
                        onClick={() => handleVerifyOrg(org.id, 'Suspended')}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#FF3155]/12 border border-[#FF3155]/30 text-[#FF6B84] hover:bg-[#FF3155]/20 cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

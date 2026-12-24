import React, { useEffect, useState } from 'react';
import {
  Activity,
  Camera,
  FileCheck2,
  Shield,
  Users,
} from 'lucide-react';
import { api, type AdminOverviewResponse } from '../lib/api';
import type { UserRole } from '../shared/types';

interface AdminCenterPageProps {
  onRefreshAll: () => Promise<void>;
}

type AdminTab = 'users' | 'memberships' | 'cameras' | 'organizations' | 'audit';

export const AdminCenterPage: React.FC<AdminCenterPageProps> = ({ onRefreshAll }) => {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('users');

  const loadAdmin = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Admin Command Center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmin();
  }, []);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setError(null);
    setFeedback(null);
    try {
      await api.updateUserRole(userId, role);
      setFeedback('Updated user role permissions and logged audit event.');
      await loadAdmin();
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleRevokeCam = async (cameraId: string) => {
    setError(null);
    try {
      await api.revokeCamera(cameraId);
      setFeedback(`Camera ${cameraId} revoked by System Admin.`);
      await loadAdmin();
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke camera.');
    }
  };

  const handleOrgStatus = async (
    orgId: string,
    status: 'Verified Partner (Demo)' | 'Pending Verification' | 'Suspended',
  ) => {
    setError(null);
    try {
      await api.verifyOrganization(orgId, status);
      setFeedback(`Updated organization status to ${status}.`);
      await loadAdmin();
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update organization.');
    }
  };

  if (loading && !data) {
    return (
      <div className="safeora-panel rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
        Loading authorized Admin Command Center…
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl bg-[#FF3155]/12 border border-[#FF3155]/35 p-6 text-sm text-[#FF90A3]">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const statTiles = [
    { label: 'Registered Users', value: data.stats.totalUsers, icon: Users, color: 'text-[#00D9FF]' },
    { label: 'Free / Premium Members', value: `${data.stats.freeMemberships} / ${data.stats.premiumMemberships}`, icon: Shield, color: 'text-[#00D6A0]' },
    { label: 'Authorized Cameras', value: data.stats.registeredCameras, icon: Camera, color: 'text-[#3478FF]' },
    { label: 'Active Incidents', value: data.stats.activeIncidents, icon: Activity, color: 'text-[#FF3155]' },
    { label: 'Verified Incidents', value: data.stats.verifiedIncidents, icon: FileCheck2, color: 'text-[#00D6A0]' },
    { label: 'Available Responders', value: data.stats.availableResponders, icon: Shield, color: 'text-[#00D9FF]' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">AUTHORIZED SYSTEM ADMIN · RBAC ENFORCED</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            Admin Command Center
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Manage platform roles, demo memberships, authorized cameras, partner organizations, and immutable audit history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdmin()}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#111C2D] border border-white/[0.12] text-[#CBD5E1] hover:border-[#00D9FF]/45 hover:text-[#00D9FF] cursor-pointer whitespace-nowrap"
        >
          Refresh Telemetry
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {statTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <div key={tile.label} className="safeora-panel rounded-xl p-4">
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span className="text-[11px] font-medium leading-tight">{tile.label}</span>
                <Icon className="w-3.5 h-3.5 text-[#00D9FF] shrink-0" />
              </div>
              <div className={`mt-2 font-mono-data text-2xl font-bold ${tile.color}`}>{tile.value}</div>
            </div>
          );
        })}
      </div>

      {/* Segmented Admin Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B1220] border border-white/[0.08] rounded-xl w-fit">
        {(
          [
            { id: 'users', label: `Users & Roles (${data.users.length})` },
            { id: 'memberships', label: `Memberships (${data.stats.activeMemberships})` },
            { id: 'cameras', label: `Cameras (${data.cameras.length})` },
            { id: 'organizations', label: `Organizations (${data.organizations.length})` },
            { id: 'audit', label: `Audit Logs (${data.auditLogs.length})` },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                : 'text-[#94A3B8] hover:text-[#F5F8FF]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tables */}
      <div className="safeora-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          {tab === 'users' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/[0.08] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">City & Phone</th>
                  <th className="px-4 py-3 font-semibold">Membership</th>
                  <th className="px-4 py-3 font-semibold">Role Permission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F5F8FF]">{u.fullName}</div>
                      <div className="text-[#94A3B8]">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1]">
                      {u.city} · <span className="font-mono-data">{u.phone}</span>
                    </td>
                    <td className="px-4 py-3 font-mono-data">
                      <span
                        className={
                          u.membership.status === 'ACTIVE_PREMIUM_DEMO'
                            ? 'text-[#00D6A0]'
                            : u.membership.status === 'ACTIVE_FREE'
                              ? 'text-[#00D9FF]'
                              : 'text-[#94A3B8]'
                        }
                      >
                        {u.membership.status === 'ACTIVE_PREMIUM_DEMO'
                          ? 'PREMIUM ACTIVE — DEMO'
                          : u.membership.status === 'ACTIVE_FREE'
                            ? 'FREE ACTIVE'
                            : 'NONE'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        onChange={(e) => void handleRoleChange(u.id, e.target.value as UserRole)}
                        className="rounded-lg bg-[#070B14] border border-white/[0.12] px-2.5 py-1.5 text-xs text-[#F5F8FF]"
                      >
                        <option value="user">user</option>
                        <option value="responder">responder</option>
                        <option value="org_admin">org_admin</option>
                        <option value="system_admin">system_admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'memberships' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/[0.08] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Member</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Method & Reference</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.users.map((u) => {
                  const isPrem = u.membership.status === 'ACTIVE_PREMIUM_DEMO';
                  const isFree = u.membership.status === 'ACTIVE_FREE';
                  return (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#F5F8FF]">{u.fullName}</div>
                        <div className="text-[#94A3B8]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-[#CBD5E1]">
                        {isPrem ? 'SAFEORA PROTECT (Lifetime)' : 'SAFEORA FREE (Forever)'}
                      </td>
                      <td className="px-4 py-3 font-mono-data text-[#F5F8FF]">
                        {isPrem ? 'PKR 1,000' : 'PKR 0'}
                      </td>
                      <td className="px-4 py-3 font-mono-data text-[#94A3B8]">
                        {isPrem
                          ? `${u.membership.paymentMethod || '—'} · ${u.membership.paymentReference || '—'}`
                          : 'No payment required'}
                      </td>
                      <td className="px-4 py-3 font-mono-data">
                        <span
                          className={
                            isPrem
                              ? 'text-[#00D6A0]'
                              : isFree
                                ? 'text-[#00D9FF]'
                                : 'text-[#94A3B8]'
                          }
                        >
                          {isPrem ? 'PREMIUM ACTIVE — DEMO' : isFree ? 'FREE ACTIVE' : 'NONE'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'cameras' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/[0.08] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Camera</th>
                  <th className="px-4 py-3 font-semibold">Owner & Consent</th>
                  <th className="px-4 py-3 font-semibold">Status & Health</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.cameras.map((cam) => (
                  <tr key={cam.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F5F8FF]">{cam.name}</div>
                      <div className="text-[#94A3B8]">{cam.locationLabel}</div>
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1]">
                      {cam.ownerName} · {cam.authorizationScope}
                    </td>
                    <td className="px-4 py-3 font-mono-data">
                      <span className={cam.status === 'online' ? 'text-[#00D6A0]' : 'text-[#FF6B84]'}>
                        {cam.status.toUpperCase()} ({cam.healthScore}%)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {cam.status !== 'revoked' ? (
                        <button
                          type="button"
                          onClick={() => void handleRevokeCam(cam.id)}
                          className="px-3 py-1 rounded-lg bg-[#FF3155]/15 border border-[#FF3155]/35 text-[#FF6B84] hover:bg-[#FF3155]/25 cursor-pointer"
                        >
                          Revoke Access
                        </button>
                      ) : (
                        <span className="text-[#64748B]">Revoked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'organizations' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/[0.08] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Type & City</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.organizations.map((org) => (
                  <tr key={org.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F5F8FF]">{org.name}</div>
                      <div className="text-[#94A3B8]">{org.address}</div>
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1]">
                      {org.type} · {org.city}
                    </td>
                    <td className="px-4 py-3 font-mono-data text-[#00D9FF]">
                      {org.verificationStatus}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={org.verificationStatus}
                        onChange={(e) =>
                          void handleOrgStatus(
                            org.id,
                            e.target.value as
                              | 'Verified Partner (Demo)'
                              | 'Pending Verification'
                              | 'Suspended',
                          )
                        }
                        className="rounded-lg bg-[#070B14] border border-white/[0.12] px-2.5 py-1.5 text-xs text-[#F5F8FF]"
                      >
                        <option value="Verified Partner (Demo)">Verified Partner (Demo)</option>
                        <option value="Pending Verification">Pending Verification</option>
                        <option value="Suspended">Suspended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'audit' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/[0.08] text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono-data text-[#94A3B8] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1] whitespace-nowrap">
                      {log.actorEmail} · <span className="font-mono-data text-[#00D9FF]">{log.actorRole}</span>
                    </td>
                    <td className="px-4 py-3 font-mono-data text-[#F5F8FF] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8]">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

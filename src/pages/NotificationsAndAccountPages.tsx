import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { api, type AuthResponse } from '../lib/api';
import type { NotificationRecord, NotificationType, UserProfile } from '../shared/types';

/* -------------------------------------------------------------------------- */
/*                               NOTIFICATIONS                                */
/* -------------------------------------------------------------------------- */

export const NotificationsPage: React.FC<{
  user: UserProfile;
  notifications: NotificationRecord[];
  onRefreshAll: () => Promise<void>;
  onNavigateMembership?: () => void;
}> = ({ user, notifications, onRefreshAll, onNavigateMembership }) => {
  const [filterType, setFilterType] = useState<'ALL' | NotificationType>('ALL');
  const [busy, setBusy] = useState(false);
  const isPremium = user.membership.status === 'ACTIVE_PREMIUM_DEMO';

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible = notifications.filter((n) => filterType === 'ALL' || n.type === filterType);

  const handleMarkRead = async (id: string) => {
    await api.markNotificationRead(id);
    await onRefreshAll();
  };

  const handleMarkAll = async () => {
    setBusy(true);
    try {
      await api.markAllNotificationsRead();
      await onRefreshAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">NOTIFICATION CENTER · DEMO LOG</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            Alerts & Activity Updates
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Review SOS alerts, incident verification updates, Safe Circle notifications, camera health events, and membership records.
          </p>
        </div>

        <button
          type="button"
          disabled={busy || unreadCount === 0}
          onClick={handleMarkAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#111C2D] border border-white/[0.12] text-[#CBD5E1] hover:border-[#00D9FF]/45 hover:text-[#00D9FF] cursor-pointer disabled:opacity-40 whitespace-nowrap"
        >
          <CheckCheck className="w-4 h-4" />
          Mark All Read ({unreadCount})
        </button>
      </div>

      {!isPremium && (
        <div className="rounded-xl bg-[#111C2D] border border-[#3478FF]/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#CBD5E1]">
            <Sparkles className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#F5F8FF]">Essential SOS & incident alerts are always free.</strong> Upgrade to SAFEORA PROTECT for Premium Notifications (priority camera status & responder dispatch telemetry).
            </span>
          </div>
          {onNavigateMembership && (
            <button
              type="button"
              onClick={onNavigateMembership}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] cursor-pointer whitespace-nowrap shrink-0"
            >
              Upgrade to Premium
            </button>
          )}
        </div>
      )}

      {/* Type filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['ALL', 'SOS Alert', 'Incident Update', 'Safe Circle', 'Membership', 'Camera Status', 'Responder Update', 'System'] as const).map(
          (t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterType === t
                  ? 'bg-[#111C2D] border border-[#00D9FF]/40 text-[#00D9FF]'
                  : 'bg-[#070B14] border border-white/[0.07] text-[#94A3B8] hover:text-[#F5F8FF]'
              }`}
            >
              {t === 'ALL' ? 'All Alerts' : t}
            </button>
          ),
        )}
      </div>

      {visible.length === 0 ? (
        <div className="safeora-panel rounded-2xl p-10 text-center">
          <Bell className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="mt-2 text-sm text-[#94A3B8]">No notifications in this category yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.read
                  ? 'bg-[#0B1220]/70 border-white/[0.06]'
                  : 'bg-[#111C2D] border-[#00D9FF]/35'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-data">
                  <span className={n.type === 'SOS Alert' ? 'text-[#FF3155] font-semibold' : 'text-[#00D9FF]'}>
                    {n.type}
                  </span>
                  <span className="text-[#64748B]">·</span>
                  <span className="text-[#94A3B8]">{new Date(n.createdAt).toLocaleString()}</span>
                  {!n.read && (
                    <>
                      <span className="text-[#64748B]">·</span>
                      <span className="text-[#00D6A0] font-semibold">UNREAD</span>
                    </>
                  )}
                </div>
                <div className="font-display text-sm font-bold text-[#F5F8FF]">{n.title}</div>
                <p className="text-xs text-[#CBD5E1]">{n.message}</p>
              </div>

              {!n.read && (
                <button
                  type="button"
                  onClick={() => void handleMarkRead(n.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#070B14] border border-white/[0.1] text-[#00D9FF] hover:border-[#00D9FF]/45 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                USER PROFILE                                */
/* -------------------------------------------------------------------------- */

export const ProfilePage: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onSwitchPersona: (auth: AuthResponse) => void;
}> = ({ user, onUserUpdated, onSwitchPersona }) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [city, setCity] = useState(user.city);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await api.updateProfile({ fullName, phone, city });
      onUserUpdated(res.user);
      setFeedback('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDemoSwitch = async (
    persona: 'member' | 'free_citizen' | 'responder' | 'org_admin' | 'system_admin',
  ) => {
    setSwitching(true);
    setError(null);
    try {
      const res = await api.demoSession(persona);
      onSwitchPersona(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch demo role.');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono-data text-[#00D9FF]">ACCOUNT & IDENTITY</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
          User Profile
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Manage your contact details, city district, membership status, and role permissions.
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 safeora-panel-glow rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F8FF]">{user.fullName}</h2>
              <p className="text-xs text-[#94A3B8]">
                {user.email} · Role: <span className="font-mono-data text-[#00D9FF]">{user.role}</span>
              </p>
            </div>
            <div className="text-right text-xs">
              <div className="text-[#94A3B8]">Membership</div>
              <div className="font-mono-data font-semibold text-[#00D6A0]">
                {user.membership.status === 'ACTIVE_PREMIUM_DEMO'
                  ? 'PREMIUM ACTIVE — DEMO'
                  : user.membership.status === 'ACTIVE_FREE'
                    ? 'FREE ACTIVE'
                    : 'PLAN NOT SELECTED'}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Primary City</label>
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
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>

        {/* Demo Persona Switcher for Judges */}
        <div className="lg:col-span-5 safeora-panel rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#F5F8FF]">Demo Role Switcher</h2>
            <span className="font-mono-data text-[10px] text-[#00D9FF]">JUDGES DEMO</span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Switch roles instantly to test Role-Based Access Control across Citizen, Responder, Org Admin, and System Admin views.
          </p>

          <div className="space-y-2 pt-1">
            {[
              { id: 'member' as const, label: 'Premium Member (SAFEORA PROTECT Demo)' },
              { id: 'free_citizen' as const, label: 'Free Member (SAFEORA FREE · Test Upgrade)' },
              { id: 'responder' as const, label: 'Authorized Responder / Operator' },
              { id: 'org_admin' as const, label: 'Organization Admin' },
              { id: 'system_admin' as const, label: 'System Admin (Admin Center)' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={switching}
                onClick={() => void handleDemoSwitch(p.id)}
                className="w-full flex items-center justify-between rounded-xl bg-[#070B14] border border-white/[0.08] hover:border-[#00D9FF]/45 px-3.5 py-2.5 text-xs font-semibold text-[#F5F8FF] transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{p.label}</span>
                <UserCheck className="w-4 h-4 text-[#00D9FF]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                             PRIVACY & SETTINGS                             */
/* -------------------------------------------------------------------------- */

export const SettingsPage: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}> = ({ user, onUserUpdated }) => {
  const [locationSharingEnabled, setLocationSharingEnabled] = useState(user.locationSharingEnabled);
  const [silentSosDefault, setSilentSosDefault] = useState(user.silentSosDefault);
  const [notifySafeCircleOnSos, setNotifySafeCircleOnSos] = useState(user.notifySafeCircleOnSos);
  const [dataRetentionDays, setDataRetentionDays] = useState(user.dataRetentionDays);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.updateProfile({
        locationSharingEnabled,
        silentSosDefault,
        notifySafeCircleOnSos,
        dataRetentionDays,
      });
      onUserUpdated(res.user);
      setFeedback('Privacy and safety settings saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono-data text-[#00D9FF]">PRIVACY, CONSENT & DATA RETENTION</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
          Security & Privacy Settings
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
          Control how SAFEORA handles your location check-ins, SOS defaults, and incident data retention window.
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl bg-[#00D6A0]/12 border border-[#00D6A0]/35 px-4 py-3 text-sm text-[#6EE7B7]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 safeora-panel-glow rounded-2xl p-6 space-y-5">
          <label className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#F5F8FF]">Voluntary Location Sharing</div>
              <div className="text-xs text-[#94A3B8] mt-0.5">
                Allow voluntary check-ins with Safe Circle contacts you explicitly authorize. Never tracks silently.
              </div>
            </div>
            <input
              type="checkbox"
              checked={locationSharingEnabled}
              onChange={(e) => setLocationSharingEnabled(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#00D9FF]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#F5F8FF]">Default to Silent SOS Mode</div>
              <div className="text-xs text-[#94A3B8] mt-0.5">
                Pre-select discreet Silent SOS whenever you open the Emergency SOS center.
              </div>
            </div>
            <input
              type="checkbox"
              checked={silentSosDefault}
              onChange={(e) => setSilentSosDefault(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#00D9FF]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08] cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#F5F8FF]">Notify Safe Circle on SOS</div>
              <div className="text-xs text-[#94A3B8] mt-0.5">
                Include configured Safe Circle contacts in your emergency SOS workflow.
              </div>
            </div>
            <input
              type="checkbox"
              checked={notifySafeCircleOnSos}
              onChange={(e) => setNotifySafeCircleOnSos(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#00D9FF]"
            />
          </label>

          <div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-[#F5F8FF]">Activity & Evidence Retention Window</span>
              <span className="font-mono-data text-[#00D9FF] font-semibold">{dataRetentionDays} days</span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5 mb-3">
              Choose how long non-critical safety logs remain retained before automatic expiry policy.
            </p>
            <input
              type="range"
              min={7}
              max={180}
              step={1}
              value={dataRetentionDays}
              onChange={(e) => setDataRetentionDays(Number(e.target.value))}
              className="w-full accent-[#00D9FF]"
            />
            <div className="flex justify-between text-[11px] font-mono-data text-[#64748B] mt-1">
              <span>7 days</span>
              <span>30 days</span>
              <span>90 days</span>
              <span>180 days</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Privacy Preferences'}
          </button>
        </form>

        <div className="lg:col-span-5 safeora-panel rounded-2xl p-6 space-y-4 text-xs text-[#CBD5E1]">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F5F8FF]">
            <ShieldCheck className="w-4 h-4 text-[#00D6A0]" />
            SAFEORA Security Guarantees
          </div>
          <div className="space-y-3 text-[#94A3B8] leading-relaxed">
            <p className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#00D9FF] shrink-0 mt-0.5" />
              <span>Private camera streams and RTSP credentials stay exclusively on server relays and are never sent to the browser.</span>
            </p>
            <p className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#00D9FF] shrink-0 mt-0.5" />
              <span>Role-based access control restricts operator verification, dispatch, and admin audit logs strictly to authorized roles.</span>
            </p>
            <p className="flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#00D9FF] shrink-0 mt-0.5" />
              <span>Basic Emergency SOS remains free and accessible regardless of membership status.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

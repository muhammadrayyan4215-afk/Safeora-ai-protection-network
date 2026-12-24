import React, { useState } from 'react';
import {
  Bell,
  Lock,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import type { SafeCircleContact, UserProfile } from '../shared/types';

interface SafeCirclePageProps {
  user: UserProfile;
  contacts: SafeCircleContact[];
  onRefreshAll: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onNavigateMembership?: () => void;
}

export const SafeCirclePage: React.FC<SafeCirclePageProps> = ({
  user,
  contacts,
  onRefreshAll,
  onUserUpdated,
  onNavigateMembership,
}) => {
  const isPremium = user.membership.status === 'ACTIVE_PREMIUM_DEMO';
  const maxFreeContacts = 3;
  const reachedFreeLimit = !isPremium && contacts.length >= maxFreeContacts;
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('Family');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notifyOnSos, setNotifyOnSos] = useState(true);
  const [shareLocationAllowed, setShareLocationAllowed] = useState(true);
  const [alertMessage, setAlertMessage] = useState('Please check in with me right now — sent via SAFEORA Safe Circle.');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await api.addSafeCircleContact({
        name,
        relationship,
        phone,
        email,
        notifyOnSos,
        shareLocationAllowed,
      });
      setName('');
      setPhone('');
      setEmail('');
      setFeedback(`Added ${name} to your Safe Circle.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add contact.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePermission = async (
    contact: SafeCircleContact,
    field: 'notifyOnSos' | 'shareLocationAllowed',
  ) => {
    setError(null);
    try {
      await api.updateSafeCircleContact(contact.id, { [field]: !contact[field] });
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update contact preference.');
    }
  };

  const handleDelete = async (contact: SafeCircleContact) => {
    setError(null);
    try {
      await api.deleteSafeCircleContact(contact.id);
      setFeedback(`Removed ${contact.name} from your Safe Circle.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove contact.');
    }
  };

  const handleToggleMasterLocation = async () => {
    setError(null);
    try {
      const res = await api.updateProfile({
        locationSharingEnabled: !user.locationSharingEnabled,
      });
      onUserUpdated(res.user);
      setFeedback(
        res.user.locationSharingEnabled
          ? 'Voluntary Safe Circle location sharing enabled.'
          : 'Voluntary location sharing paused. Nobody can view your location.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update location setting.');
    }
  };

  const handleShareCheckIn = async () => {
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.shareSafeCircleLocation();
      setFeedback(`Voluntary location check-in shared (demo) with: ${res.sharedWith.join(', ')}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share location.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.sendSafeCircleAlert(alertMessage);
      setFeedback(`Safe Circle alert sent (demo) to ${res.recipientCount} contact(s): ${res.recipients.join(', ')}.`);
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send Safe Circle alert.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">FAMILY & TRUSTED CONTACTS</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            Safe Circle
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1 max-w-2xl">
            Stay connected with trusted family members and neighbors. You control when to share your location—SAFEORA never silently tracks anyone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleMasterLocation}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              user.locationSharingEnabled
                ? 'bg-[#00D6A0]/15 border-[#00D6A0]/45 text-[#00D6A0]'
                : 'bg-[#111C2D] border-white/[0.12] text-[#94A3B8]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Location Sharing: {user.locationSharingEnabled ? 'ON (Voluntary)' : 'OFF'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleShareCheckIn}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            Share Location Check-In
          </button>
        </div>
      </div>

      <div className="safeora-panel rounded-xl px-4 py-3.5 flex items-start gap-3 text-xs text-[#CBD5E1]">
        <Lock className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#F5F8FF]">Voluntary Consent Control:</strong> Every contact has independent SOS Alert and Location Permission switches. You can revoke access or remove a contact in one click.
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
        {/* Left: Trusted Contacts List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#F5F8FF]">
              Trusted Contacts ({isPremium ? `${contacts.length} · Unlimited` : `${contacts.length} / ${maxFreeContacts} Free`})
            </h2>
            {!isPremium && onNavigateMembership && (
              <button
                type="button"
                onClick={onNavigateMembership}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D9FF] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Upgrade for Unlimited Contacts
              </button>
            )}
          </div>

          {contacts.length === 0 ? (
            <div className="safeora-panel rounded-2xl p-8 text-center">
              <Users className="w-8 h-8 text-[#00D9FF] mx-auto" />
              <h3 className="mt-3 font-display text-base font-bold text-[#F5F8FF]">
                Your Safe Circle Is Empty
              </h3>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Add family members or trusted neighbors on the right to enable emergency alerts and voluntary check-ins.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {contacts.map((c) => (
                <div key={c.id} className="safeora-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-bold text-[#F5F8FF]">{c.name}</span>
                      <span className="text-xs text-[#00D9FF]">· {c.relationship}</span>
                    </div>
                    <div className="text-xs font-mono-data text-[#94A3B8]">
                      {c.phone} {c.email ? `· ${c.email}` : ''}
                    </div>
                    {c.lastSharedAt && (
                      <div className="text-[11px] text-[#00D6A0]">
                        Last voluntary check-in: {new Date(c.lastSharedAt).toLocaleTimeString()}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTogglePermission(c, 'notifyOnSos')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        c.notifyOnSos
                          ? 'bg-[#FF3155]/15 border-[#FF3155]/40 text-[#FF6B84]'
                          : 'bg-[#070B14] border-white/[0.08] text-[#64748B]'
                      }`}
                    >
                      SOS Alert: {c.notifyOnSos ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePermission(c, 'shareLocationAllowed')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        c.shareLocationAllowed
                          ? 'bg-[#00D9FF]/15 border-[#00D9FF]/40 text-[#00D9FF]'
                          : 'bg-[#070B14] border-white/[0.08] text-[#64748B]'
                      }`}
                    >
                      Location: {c.shareLocationAllowed ? 'Allowed' : 'Blocked'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      aria-label={`Remove ${c.name}`}
                      className="p-2 rounded-lg bg-[#070B14] border border-white/[0.08] text-[#94A3B8] hover:text-[#FF3155] hover:border-[#FF3155]/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Circle Alert Card */}
          <form onSubmit={handleSendAlert} className="safeora-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF3155]" />
              <h3 className="font-display text-base font-bold text-[#F5F8FF]">
                Send Quick Safe Circle Alert (Demo)
              </h3>
            </div>
            <input
              type="text"
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FF3155] hover:bg-[#ff4666] text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              Send Alert to Permitted Contacts
            </button>
          </form>
        </div>

        {/* Right: Add Trusted Contact Form */}
        <form onSubmit={handleAddContact} className="lg:col-span-5 safeora-panel-glow rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#00D9FF]" />
            <h2 className="font-display text-lg font-bold text-[#F5F8FF]">Add Trusted Contact</h2>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Omar Khan"
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Relationship</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3 py-2.5 text-sm text-[#F5F8FF]"
              >
                {['Family', 'Spouse', 'Parent', 'Sibling', 'Trusted Neighbor', 'Colleague'].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Phone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Email (Optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contact@example.com"
              className="w-full rounded-xl bg-[#070B14] border border-white/[0.12] px-3.5 py-2.5 text-sm text-[#F5F8FF] focus:outline-none focus:border-[#00D9FF]"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={notifyOnSos}
                onChange={(e) => setNotifyOnSos(e.target.checked)}
                className="accent-[#00D9FF]"
              />
              Notify when I trigger Emergency SOS
            </label>
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={shareLocationAllowed}
                onChange={(e) => setShareLocationAllowed(e.target.checked)}
                className="accent-[#00D9FF]"
              />
              Allow receiving my voluntary location check-ins
            </label>
          </div>

          {reachedFreeLimit && (
            <div className="rounded-xl bg-[#3478FF]/12 border border-[#00D9FF]/35 p-3.5 space-y-2 text-xs">
              <p className="font-semibold text-[#F5F8FF]">
                SAFEORA FREE limit reached ({maxFreeContacts} trusted contacts)
              </p>
              <p className="text-[#CBD5E1]">
                Core SOS alerts remain free for your existing contacts. Upgrade to SAFEORA PROTECT for unlimited family contacts and Advanced Family Safety Tools.
              </p>
              {onNavigateMembership && (
                <button
                  type="button"
                  onClick={onNavigateMembership}
                  className="px-3.5 py-1.5 rounded-lg font-semibold bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] cursor-pointer"
                >
                  Upgrade to Premium
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || reachedFreeLimit}
            className="w-full py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
          >
            {reachedFreeLimit
              ? 'Free Limit Reached (3 Contacts)'
              : busy
                ? 'Adding…'
                : 'Add to Safe Circle'}
          </button>
        </form>
      </div>
    </div>
  );
};

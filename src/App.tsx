import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  Camera,
  CreditCard,
  Eye,
  FileWarning,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { SafeoraLoadingScreen, SafeoraLogo } from './components/SafeoraLogo';
import { SafetyMap } from './components/SafetyMap';
import { api, setAuthToken, type AuthResponse, type MapOverviewResponse } from './lib/api';
import { AdminCenterPage } from './pages/AdminCenterPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AiMonitoringPage } from './pages/AiMonitoringPage';
import { AuthPages, type AuthMode } from './pages/AuthPages';
import { CctvNetworkPage } from './pages/CctvNetworkPage';
import { EmergencySosPage } from './pages/EmergencySosPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { LandingPage } from './pages/LandingPage';
import { MembershipPage } from './pages/MembershipPage';
import {
  NotificationsPage,
  ProfilePage,
  SettingsPage,
} from './pages/NotificationsAndAccountPages';
import { OverviewDashboard, type NavSection } from './pages/OverviewDashboard';
import { RespondersAndOrgsPage } from './pages/RespondersAndOrgsPage';
import { SafeCirclePage } from './pages/SafeCirclePage';
import type {
  CameraRecord,
  IncidentRecord,
  NotificationRecord,
  OrganizationRecord,
  ResponderRecord,
  SafeCircleContact,
  UserProfile,
} from './shared/types';

type TopView = 'landing' | 'auth' | 'free-sos' | 'membership-gate' | 'app';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'red' | 'cyan';
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'map', label: 'Live Safety Map', icon: MapIcon },
  { id: 'ai-monitoring', label: 'AI Monitoring', icon: Eye },
  { id: 'cctv', label: 'CCTV Network', icon: Camera },
  { id: 'sos', label: 'Emergency SOS', icon: AlertTriangle, accent: 'red' },
  { id: 'incidents', label: 'Incidents', icon: FileWarning },
  { id: 'safe-circle', label: 'Safe Circle', icon: Users },
  { id: 'responders', label: 'Responders', icon: Shield },
  { id: 'organizations', label: 'Organizations', icon: Building2 },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'membership', label: 'Membership', icon: CreditCard },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'admin', label: 'Admin Center', icon: ShieldCheck, accent: 'cyan', adminOnly: true },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [liveAiConfigured, setLiveAiConfigured] = useState(false);

  const [view, setView] = useState<TopView>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickDemoLoading, setQuickDemoLoading] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [mapData, setMapData] = useState<MapOverviewResponse | null>(null);
  const [cameras, setCameras] = useState<CameraRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [responders, setResponders] = useState<ResponderRecord[]>([]);
  const [safeCircle, setSafeCircle] = useState<SafeCircleContact[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((res) => {
        if (active) setLiveAiConfigured(Boolean(res.liveAiConfigured));
      })
      .catch(() => {
        // Health check fallback
      })
      .finally(() => {
        if (active) {
          window.setTimeout(() => setBooting(false), 260);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    const [mapRes, camRes, incRes, orgRes, respRes, circleRes, notifRes] = await Promise.all([
      api.getMapOverview(),
      api.getCameras(),
      api.getIncidents(),
      api.getOrganizations(),
      api.getResponders(),
      api.getSafeCircle(),
      api.getNotifications(),
    ]);
    setMapData(mapRes);
    setCameras(camRes.cameras);
    setIncidents(incRes.incidents);
    setOrganizations(orgRes.organizations);
    setResponders(respRes.responders);
    setSafeCircle(circleRes.contacts);
    setNotifications(notifRes.notifications);
  }, []);

  const handleAuthSuccess = useCallback(
    async (auth: AuthResponse, preferredSection?: NavSection) => {
      setAuthToken(auth.token);
      setUser(auth.user);
      await refreshWorkspaceData();

      const hasChosenPlan =
        auth.user.membership.status === 'ACTIVE_FREE' ||
        auth.user.membership.status === 'ACTIVE_PREMIUM_DEMO';

      if (hasChosenPlan || auth.nextStep === 'dashboard') {
        setSection(preferredSection || (auth.user.role === 'system_admin' ? 'overview' : 'overview'));
        setView('app');
      } else {
        setView('membership-gate');
      }
    },
    [refreshWorkspaceData],
  );

  const handleQuickDemoFromLanding = async (persona: 'member' | 'system_admin' | 'responder') => {
    setQuickDemoLoading(true);
    try {
      const auth = await api.demoSession(persona);
      await handleAuthSuccess(auth, persona === 'system_admin' ? 'admin' : 'overview');
    } finally {
      setQuickDemoLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore session cleanup error
    }
    setAuthToken(null);
    setUser(null);
    setSection('overview');
    setMobileMenuOpen(false);
    setView('landing');
  };

  const handleSelectIncident = (inc: IncidentRecord) => {
    setSelectedIncidentId(inc.id);
    setSection('incidents');
  };

  if (booting) {
    return <SafeoraLoadingScreen message="Connecting to SAFEORA AI Protection Network…" />;
  }

  // Standalone Free Emergency SOS (accessible even without account or paid membership)
  if (view === 'free-sos') {
    return (
      <EmergencySosPage
        user={user}
        safeCircleContacts={safeCircle}
        standalone
        onBack={() =>
          setView(
            user
              ? user.membership.status === 'NONE'
                ? 'membership-gate'
                : 'app'
              : 'landing',
          )
        }
        onRefreshAll={user ? refreshWorkspaceData : undefined}
      />
    );
  }

  // Public Landing Page
  if (view === 'landing') {
    return (
      <LandingPage
        demoLoading={quickDemoLoading}
        onNavigateAuth={(mode) => {
          setAuthMode(mode);
          setView('auth');
        }}
        onQuickDemo={(persona) => void handleQuickDemoFromLanding(persona)}
        onOpenFreeSos={() => setView('free-sos')}
      />
    );
  }

  // Auth Flow (Login / Sign Up / Forgot / Reset)
  if (view === 'auth') {
    return (
      <AuthPages
        initialMode={authMode}
        onSuccess={(auth) => void handleAuthSuccess(auth)}
        onBackHome={() => setView('landing')}
        onOpenFreeSos={() => setView('free-sos')}
      />
    );
  }

  // Post-Signup Membership Activation Screen (with Free SOS always reachable)
  if (view === 'membership-gate' && user) {
    return (
      <MembershipPage
        user={user}
        standalone
        onActivated={(updated) => {
          setUser(updated);
          void refreshWorkspaceData();
          setSection('overview');
          setView('app');
        }}
        onContinueDashboard={() => {
          setSection('overview');
          setView('app');
        }}
        onOpenFreeSos={() => setView('free-sos')}
      />
    );
  }

  // Authenticated Main Command Center Shell
  if (!user || !mapData) {
    return <SafeoraLoadingScreen message="Loading live safety workspace…" />;
  }

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user.role === 'system_admin',
  );
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const activeNavMeta = visibleNavItems.find((n) => n.id === section) || visibleNavItems[0];

  const handleSelectNav = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F5F8FF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#0B1220] border-r border-white/[0.08] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleSelectNav('overview')}
            className="text-left cursor-pointer focus-visible:outline-none"
          >
            <SafeoraLogo variant="full" size={34} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? item.accent === 'red'
                      ? 'bg-[#FF3155]/18 text-[#FF6B84] border border-[#FF3155]/40'
                      : 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                    : item.accent === 'red'
                      ? 'text-[#FF6B84] hover:bg-[#FF3155]/10 border border-transparent'
                      : 'text-[#94A3B8] hover:text-[#F5F8FF] hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifCount > 0 && (
                  <span className="font-mono-data text-[11px] font-bold text-[#00D9FF]">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Account Summary */}
        <div className="p-4 border-t border-white/[0.08] space-y-3">
          <div className="rounded-xl bg-[#070B14] border border-white/[0.07] p-3">
            <div className="text-xs font-semibold text-[#F5F8FF] truncate">{user.fullName}</div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8] flex items-center justify-between gap-2">
              <span className="font-mono-data text-[#00D9FF]">{user.role}</span>
              <span className="font-mono-data text-[#00D6A0]">
                {user.membership.status === 'ACTIVE_PREMIUM_DEMO'
                  ? 'PROTECT'
                  : user.membership.status === 'ACTIVE_FREE'
                    ? 'FREE'
                    : 'SELECT PLAN'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#FF6B84] hover:bg-[#FF3155]/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[1000] lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[84vw] bg-[#0B1220] border-r border-white/[0.1] flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.08]">
              <SafeoraLogo variant="full" size={32} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#94A3B8] hover:text-[#F5F8FF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#111C2D] text-[#00D9FF] border border-[#00D9FF]/30'
                        : 'text-[#94A3B8] hover:text-[#F5F8FF]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.id === 'notifications' && unreadNotifCount > 0 && (
                      <span className="font-mono-data text-xs text-[#00D9FF]">{unreadNotifCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold bg-[#111C2D] text-[#FF6B84] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#070B14]/90 backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg bg-[#111C2D] border border-white/[0.1] text-[#CBD5E1] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#94A3B8] hidden sm:inline">SAFEORA</span>
              <span className="text-[#64748B] hidden sm:inline">/</span>
              <span className="font-display font-bold text-[#F5F8FF] truncate">
                {activeNavMeta.label}
              </span>
              <span className="text-[#64748B] hidden md:inline">·</span>
              <span className="font-mono-data text-[11px] text-[#00D9FF] hidden md:inline whitespace-nowrap">
                DEMO MODE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectNav('sos')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#FF3155] hover:bg-[#ff4666] text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Emergency SOS
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewDashboard
              user={user}
              mapData={mapData}
              safeCircleContacts={safeCircle}
              onNavigate={handleSelectNav}
              onSelectIncident={handleSelectIncident}
              onRefreshAll={refreshWorkspaceData}
            />
          )}

          {section === 'map' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-mono-data text-[#00D9FF]">INTERACTIVE METROPOLITAN GRID · DEMO</p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
                  Live Safety Map
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  Explore emergency stations, authorized CCTV cameras, demo responders, and active incidents with live layer filters and GPS location.
                </p>
              </div>
              <SafetyMap
                cityCenters={mapData.cityCenters}
                emergencyPois={mapData.emergencyPois}
                cameras={mapData.cameras}
                incidents={mapData.incidents}
                responders={mapData.responders}
                defaultCity={user.city}
                heightClass="h-[72vh] min-h-[540px]"
                onSelectIncident={handleSelectIncident}
              />
            </div>
          )}

          {section === 'ai-monitoring' && (
            <AiMonitoringPage
              user={user}
              cameras={cameras}
              incidents={incidents}
              responders={responders}
              onRefreshAll={refreshWorkspaceData}
              onSelectIncident={handleSelectIncident}
            />
          )}

          {section === 'cctv' && (
            <CctvNetworkPage
              user={user}
              cameras={cameras}
              incidents={incidents}
              onRefreshAll={refreshWorkspaceData}
            />
          )}

          {section === 'sos' && (
            <EmergencySosPage
              user={user}
              safeCircleContacts={safeCircle}
              onRefreshAll={refreshWorkspaceData}
            />
          )}

          {section === 'incidents' && (
            <IncidentsPage
              user={user}
              incidents={incidents}
              responders={responders}
              initialSelectedId={selectedIncidentId}
              onRefreshAll={refreshWorkspaceData}
              onNavigateMembership={() => handleSelectNav('membership')}
            />
          )}

          {section === 'safe-circle' && (
            <SafeCirclePage
              user={user}
              contacts={safeCircle}
              onRefreshAll={refreshWorkspaceData}
              onUserUpdated={setUser}
              onNavigateMembership={() => handleSelectNav('membership')}
            />
          )}

          {section === 'responders' && (
            <RespondersAndOrgsPage
              mode="responders"
              user={user}
              responders={responders}
              organizations={organizations}
              incidents={incidents}
              onRefreshAll={refreshWorkspaceData}
            />
          )}

          {section === 'organizations' && (
            <RespondersAndOrgsPage
              mode="organizations"
              user={user}
              responders={responders}
              organizations={organizations}
              incidents={incidents}
              onRefreshAll={refreshWorkspaceData}
            />
          )}

          {section === 'assistant' && (
            <AiAssistantPage user={user} liveAiConfigured={liveAiConfigured} />
          )}

          {section === 'notifications' && (
            <NotificationsPage
              user={user}
              notifications={notifications}
              onRefreshAll={refreshWorkspaceData}
              onNavigateMembership={() => handleSelectNav('membership')}
            />
          )}

          {section === 'membership' && (
            <MembershipPage
              user={user}
              onActivated={(updated) => {
                setUser(updated);
                void refreshWorkspaceData();
              }}
              onContinueDashboard={() => handleSelectNav('overview')}
              onOpenFreeSos={() => handleSelectNav('sos')}
            />
          )}

          {section === 'profile' && (
            <ProfilePage
              user={user}
              onUserUpdated={setUser}
              onSwitchPersona={(auth) => void handleAuthSuccess(auth, 'overview')}
            />
          )}

          {section === 'settings' && (
            <SettingsPage user={user} onUserUpdated={setUser} />
          )}

          {section === 'admin' && user.role === 'system_admin' && (
            <AdminCenterPage onRefreshAll={refreshWorkspaceData} />
          )}
        </main>
      </div>
    </div>
  );
}

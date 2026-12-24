import type {
  AuditLogRecord,
  CameraRecord,
  EmergencyServicePoi,
  IncidentCategory,
  IncidentPriority,
  IncidentRecord,
  IncidentStatus,
  MembershipRecord,
  NotificationRecord,
  OrganizationRecord,
  OrganizationType,
  ResponderRecord,
  ResponderStatus,
  SafeCircleContact,
  UserProfile,
  UserRole,
} from '../shared/types';

// Keep auth Bearer token strictly in React/JS memory (never localStorage or sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  nextStep: 'membership' | 'dashboard';
}

export interface MapOverviewResponse {
  isDemo: boolean;
  cityCenters: Record<string, { lat: number; lng: number }>;
  emergencyPois: EmergencyServicePoi[];
  cameras: CameraRecord[];
  incidents: IncidentRecord[];
  responders: ResponderRecord[];
}

export interface AdminOverviewResponse {
  stats: {
    totalUsers: number;
    activeMemberships: number;
    freeMemberships: number;
    premiumMemberships: number;
    registeredCameras: number;
    activeIncidents: number;
    verifiedIncidents: number;
    availableResponders: number;
    totalOrganizations: number;
  };
  users: UserProfile[];
  cameras: CameraRecord[];
  organizations: OrganizationRecord[];
  responders: ResponderRecord[];
  incidents: IncidentRecord[];
  auditLogs: AuditLogRecord[];
}

export const api = {
  // Public & Health
  health: () =>
    apiRequest<{ status: string; demoMode: boolean; liveAiConfigured: boolean }>('/api/health'),

  getPublicEmergencyInfo: () =>
    apiRequest<{
      isDemo: boolean;
      freeSosPolicy: string;
      emergencyNumbers: Array<{ service: string; number: string; region: string }>;
      disclaimer: string;
    }>('/api/public/emergency-info'),

  // Authentication
  signup: (payload: {
    fullName: string;
    email: string;
    phone: string;
    city: string;
    password: string;
    confirmPassword: string;
  }) => apiRequest<AuthResponse>('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  demoSession: (persona: 'member' | 'free_citizen' | 'responder' | 'org_admin' | 'system_admin') =>
    apiRequest<AuthResponse>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ persona }),
    }),

  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),

  forgotPassword: (email: string) =>
    apiRequest<{ ok: boolean; message: string; demoResetCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { resetCode: string; newPassword: string; confirmPassword: string }) =>
    apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Profile
  updateProfile: (
    payload: Partial<
      Pick<
        UserProfile,
        | 'fullName'
        | 'phone'
        | 'city'
        | 'locationSharingEnabled'
        | 'dataRetentionDays'
        | 'silentSosDefault'
        | 'notifySafeCircleOnSos'
      >
    >,
  ) => apiRequest<{ user: UserProfile }>('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Membership (FREE + PREMIUM Demo)
  selectFreeMembership: () =>
    apiRequest<{
      membership: MembershipRecord;
      user: UserProfile;
      notice: string;
      alreadyPremium?: boolean;
    }>('/api/membership/select-free', { method: 'POST' }),

  activateDemoMembership: (payload: { paymentMethod: string; paymentReference: string }) =>
    apiRequest<{
      membership: MembershipRecord;
      user: UserProfile;
      notice: string;
      alreadyPremium?: boolean;
    }>('/api/membership/activate-demo', { method: 'POST', body: JSON.stringify(payload) }),

  // Map
  getMapOverview: () => apiRequest<MapOverviewResponse>('/api/map/overview'),

  // Emergency SOS (Always Free)
  triggerSos: (payload: {
    category: IncidentCategory;
    description: string;
    silentMode: boolean;
    city?: string;
    lat?: number;
    lng?: number;
    locationLabel?: string;
    shareLocation: boolean;
    evidenceNote?: string;
  }) =>
    apiRequest<{
      incident: IncidentRecord;
      notifiedContacts: Array<{ id: string; name: string; relationship: string }>;
      officialDispatchConnected: boolean;
      directEmergencyInstructions: string;
    }>('/api/sos', { method: 'POST', body: JSON.stringify(payload) }),

  // Incidents & AI Detection
  getIncidents: () => apiRequest<{ incidents: IncidentRecord[] }>('/api/incidents'),

  createIncident: (payload: {
    title: string;
    description: string;
    category: IncidentCategory;
    priority: IncidentPriority;
    city?: string;
    locationLabel: string;
    evidenceRef?: string;
  }) => apiRequest<{ incident: IncidentRecord }>('/api/incidents', { method: 'POST', body: JSON.stringify(payload) }),

  triggerAiDemoDetection: (payload: { cameraId: string; eventType: string }) =>
    apiRequest<{ incident: IncidentRecord; deduplicated: boolean; message?: string }>(
      '/api/incidents/ai-detect-demo',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  verifyIncident: (id: string, payload: { decision: 'confirm' | 'unverified' | 'reject'; note?: string }) =>
    apiRequest<{ incident: IncidentRecord }>(`/api/incidents/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  assignResponder: (id: string, responderId: string) =>
    apiRequest<{ incident: IncidentRecord; responder: ResponderRecord }>(`/api/incidents/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ responderId }),
    }),

  updateIncidentStatus: (id: string, payload: { status: IncidentStatus; note?: string }) =>
    apiRequest<{ incident: IncidentRecord }>(`/api/incidents/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addIncidentNote: (id: string, text: string) =>
    apiRequest<{ incident: IncidentRecord }>(`/api/incidents/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Judges Interactive Demo Scenario
  runDemoScenarioStep: (step: number, incidentId?: string) =>
    apiRequest<{ incident: IncidentRecord; responder?: ResponderRecord; stageSummary: string }>(
      '/api/demo/scenario/step',
      { method: 'POST', body: JSON.stringify({ step, incidentId }) },
    ),

  // Cameras
  getCameras: () => apiRequest<{ cameras: CameraRecord[] }>('/api/cameras'),

  registerCamera: (payload: {
    name: string;
    locationLabel: string;
    city: string;
    type: CameraRecord['type'];
    ownerName: string;
    consentConfirmed: boolean;
    authorizationScope: CameraRecord['authorizationScope'];
    isPublicSafeZone: boolean;
    streamReference?: string;
    simulatedFeedKey: CameraRecord['simulatedFeedKey'];
  }) => apiRequest<{ camera: CameraRecord }>('/api/cameras', { method: 'POST', body: JSON.stringify(payload) }),

  updateCameraStatus: (id: string, status: 'online' | 'offline') =>
    apiRequest<{ camera: CameraRecord }>(`/api/cameras/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  revokeCamera: (id: string) =>
    apiRequest<{ camera: CameraRecord }>(`/api/cameras/${id}/revoke`, { method: 'POST' }),

  // Safe Circle
  getSafeCircle: () =>
    apiRequest<{
      contacts: SafeCircleContact[];
      locationSharingEnabled: boolean;
      maxContacts: number | null;
      isPremium: boolean;
    }>('/api/safe-circle'),

  addSafeCircleContact: (payload: {
    name: string;
    relationship: string;
    phone: string;
    email: string;
    notifyOnSos: boolean;
    shareLocationAllowed: boolean;
  }) =>
    apiRequest<{ contact: SafeCircleContact }>('/api/safe-circle', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSafeCircleContact: (
    id: string,
    payload: Partial<Pick<SafeCircleContact, 'notifyOnSos' | 'shareLocationAllowed'>>,
  ) =>
    apiRequest<{ contact: SafeCircleContact }>(`/api/safe-circle/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteSafeCircleContact: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/safe-circle/${id}`, { method: 'DELETE' }),

  shareSafeCircleLocation: () =>
    apiRequest<{ ok: boolean; sharedWith: string[]; timestamp: string }>('/api/safe-circle/share-location', {
      method: 'POST',
    }),

  sendSafeCircleAlert: (message: string) =>
    apiRequest<{ ok: boolean; recipientCount: number; recipients: string[] }>('/api/safe-circle/alert', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Organizations & Responders
  getOrganizations: () => apiRequest<{ organizations: OrganizationRecord[] }>('/api/organizations'),

  registerOrganization: (payload: {
    name: string;
    type: OrganizationType;
    city: string;
    address: string;
    contactNumber: string;
  }) =>
    apiRequest<{ organization: OrganizationRecord }>('/api/organizations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyOrganization: (id: string, verificationStatus: OrganizationRecord['verificationStatus']) =>
    apiRequest<{ organization: OrganizationRecord }>(`/api/organizations/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    }),

  getResponders: () => apiRequest<{ responders: ResponderRecord[] }>('/api/responders'),

  addResponder: (payload: {
    name: string;
    organizationId: string;
    roleTitle: string;
    badgeCode: string;
  }) =>
    apiRequest<{ responder: ResponderRecord }>('/api/responders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateResponderStatus: (id: string, status: ResponderStatus) =>
    apiRequest<{ responder: ResponderRecord }>(`/api/responders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Notifications
  getNotifications: () => apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    apiRequest<{ notification: NotificationRecord }>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  // AI Safety Assistant
  chatAssistant: (message: string) =>
    apiRequest<{ reply: string; mode: 'LIVE_GEMINI' | 'DEMO_ASSISTANT'; timestamp: string }>(
      '/api/assistant/chat',
      { method: 'POST', body: JSON.stringify({ message }) },
    ),

  // Admin Command Center
  getAdminOverview: () => apiRequest<AdminOverviewResponse>('/api/admin/overview'),

  updateUserRole: (id: string, role: UserRole) =>
    apiRequest<{ user: UserProfile }>(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
};

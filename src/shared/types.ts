export type UserRole = 'user' | 'responder' | 'org_admin' | 'system_admin';

export type MembershipPlanId = 'FREE' | 'PROTECT';

export type MembershipStatus = 'NONE' | 'ACTIVE_FREE' | 'ACTIVE_PREMIUM_DEMO';

export interface MembershipRecord {
  userId: string;
  planId: MembershipPlanId;
  planName: 'SAFEORA FREE' | 'SAFEORA PROTECT';
  amountPkr: number;
  paymentType: 'FREE_FOREVER' | 'ONE_TIME_LIFETIME';
  status: MembershipStatus;
  paymentMethod?: string;
  paymentReference?: string;
  activatedAt?: string;
  isDemo: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  role: UserRole;
  locationSharingEnabled: boolean;
  dataRetentionDays: number;
  silentSosDefault: boolean;
  notifySafeCircleOnSos: boolean;
  organizationId?: string;
  createdAt: string;
  membership: MembershipRecord;
}

export type CameraStatus = 'online' | 'offline' | 'revoked';

export interface CameraActivityLog {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
}

export interface CameraRecord {
  id: string;
  ownerUserId: string;
  ownerName: string;
  name: string;
  locationLabel: string;
  city: string;
  lat: number;
  lng: number;
  type: 'Street Corridor' | 'Commercial Plaza' | 'Residential Perimeter' | 'Traffic Intersection' | 'Community Entrance';
  consentConfirmed: boolean;
  authorizationScope: 'Owner Authorized' | 'Explicit Written Consent';
  isPublicSafeZone: boolean;
  status: CameraStatus;
  healthScore: number;
  streamConfigured: boolean;
  maskedStreamRef: string;
  simulatedFeedKey: 'traffic' | 'plaza' | 'entrance';
  isDemo: boolean;
  activityLogs: CameraActivityLog[];
  createdAt: string;
}

export type IncidentCategory =
  | 'Fire'
  | 'Accident'
  | 'Medical'
  | 'Theft Report'
  | 'Personal Safety'
  | 'Property Safety'
  | 'Other';

export type IncidentStatus =
  | 'New'
  | 'Under Review'
  | 'Verified'
  | 'Assigned'
  | 'Responding'
  | 'Resolved'
  | 'Rejected / False Alarm';

export type IncidentPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export interface IncidentTimelineEvent {
  id: string;
  timestamp: string;
  stage: 'DETECT' | 'VERIFY' | 'ALERT' | 'RESPOND' | 'PROTECT' | 'SYSTEM';
  title: string;
  description: string;
  actor: string;
}

export interface IncidentNote {
  id: string;
  timestamp: string;
  author: string;
  authorRole: string;
  text: string;
}

export interface IncidentRecord {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  source: 'AI Camera Analysis (Demo)' | 'Emergency SOS' | 'Community Safety Report' | 'Authorized Operator';
  cameraId?: string;
  cameraName?: string;
  reportedByUserId?: string;
  reportedByName?: string;
  lat: number;
  lng: number;
  locationLabel: string;
  city: string;
  confidence?: number;
  isAiPossibleIncident: boolean;
  isDemo: boolean;
  status: IncidentStatus;
  priority: IncidentPriority;
  verificationStatus: 'Awaiting Review' | 'Verified by Operator' | 'Unverified' | 'Rejected / False Alarm';
  assignedResponderId?: string;
  assignedResponderName?: string;
  assignedOrgId?: string;
  assignedOrgName?: string;
  evidenceRef?: string;
  silentMode?: boolean;
  notes: IncidentNote[];
  timeline: IncidentTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export type OrganizationType =
  | 'Police'
  | 'Ambulance'
  | 'Fire Department'
  | 'Rescue Services'
  | 'Help Foundation'
  | 'Community Safety Team';

export interface OrganizationRecord {
  id: string;
  name: string;
  type: OrganizationType;
  city: string;
  address: string;
  contactNumber: string;
  verificationStatus: 'Verified Partner (Demo)' | 'Pending Verification' | 'Suspended';
  lat: number;
  lng: number;
  isDemo: boolean;
  createdAt: string;
}

export type ResponderStatus = 'Available' | 'En Route' | 'On Scene' | 'Busy';

export interface ResponderRecord {
  id: string;
  name: string;
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  roleTitle: string;
  badgeCode: string;
  status: ResponderStatus;
  city: string;
  lat: number;
  lng: number;
  activeIncidentId?: string;
  isDemo: boolean;
}

export interface SafeCircleContact {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  notifyOnSos: boolean;
  shareLocationAllowed: boolean;
  lastSharedAt?: string;
  createdAt: string;
}

export type NotificationType =
  | 'SOS Alert'
  | 'Incident Update'
  | 'Safe Circle'
  | 'Membership'
  | 'Camera Status'
  | 'Responder Update'
  | 'System';

export interface NotificationRecord {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface EmergencyServicePoi {
  id: string;
  name: string;
  category: 'police' | 'hospital' | 'fire' | 'rescue';
  city: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  isDemo: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: 'LIVE_GEMINI' | 'DEMO_ASSISTANT';
  timestamp: string;
}

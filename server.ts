import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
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
  NotificationType,
  OrganizationRecord,
  OrganizationType,
  ResponderRecord,
  ResponderStatus,
  SafeCircleContact,
  UserProfile,
  UserRole,
} from './src/shared/types.js';

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  role: UserRole;
  passwordHash: string;
  salt: string;
  locationSharingEnabled: boolean;
  dataRetentionDays: number;
  silentSosDefault: boolean;
  notifySafeCircleOnSos: boolean;
  organizationId?: string;
  createdAt: string;
}

interface StoredCamera extends CameraRecord {
  // Stored server-side only; never returned to client
  privateStreamCredentialHash?: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  expiresAt: number;
}

interface ResetTokenRecord {
  token: string;
  userId: string;
  expiresAt: number;
}

interface AuthenticatedRequest extends Request {
  user?: StoredUser;
  authToken?: string;
}

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const RESET_TTL_MS = 1000 * 60 * 15; // 15 minutes

// --- Cryptographic helpers ---
function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function sanitizeText(value: unknown, maxLen = 240): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// --- In-memory prototype database ---
const users = new Map<string, StoredUser>();
const memberships = new Map<string, MembershipRecord>();
const sessions = new Map<string, SessionRecord>();
const resetTokens = new Map<string, ResetTokenRecord>();
const cameras = new Map<string, StoredCamera>();
const incidents = new Map<string, IncidentRecord>();
const organizations = new Map<string, OrganizationRecord>();
const responders = new Map<string, ResponderRecord>();
const safeCircleContacts = new Map<string, SafeCircleContact>();
const notifications: NotificationRecord[] = [];
const auditLogs: AuditLogRecord[] = [];

// City centers for realistic map navigation
const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  Lahore: { lat: 31.5204, lng: 74.3587 },
  Karachi: { lat: 24.8607, lng: 67.0011 },
  Islamabad: { lat: 33.6844, lng: 73.0479 },
};

const emergencyPois: EmergencyServicePoi[] = [
  // Lahore
  {
    id: 'POI-LHR-POL-1',
    name: 'Gulberg Police Station (Demo)',
    category: 'police',
    city: 'Lahore',
    address: 'Main Boulevard Gulberg III, Lahore',
    phone: '15',
    lat: 31.5112,
    lng: 74.3496,
    isDemo: true,
  },
  {
    id: 'POI-LHR-POL-2',
    name: 'Model Town Police HQ (Demo)',
    category: 'police',
    city: 'Lahore',
    address: 'Block C, Model Town, Lahore',
    phone: '15',
    lat: 31.4838,
    lng: 74.3264,
    isDemo: true,
  },
  {
    id: 'POI-LHR-HOSP-1',
    name: 'Services Hospital Emergency (Demo)',
    category: 'hospital',
    city: 'Lahore',
    address: 'Jail Road, Shadman, Lahore',
    phone: '1122',
    lat: 31.5406,
    lng: 74.3315,
    isDemo: true,
  },
  {
    id: 'POI-LHR-HOSP-2',
    name: 'Doctors Hospital & Medical Center (Demo)',
    category: 'hospital',
    city: 'Lahore',
    address: 'Canal Bank Road, Johar Town, Lahore',
    phone: '1122',
    lat: 31.4792,
    lng: 74.2798,
    isDemo: true,
  },
  {
    id: 'POI-LHR-FIRE-1',
    name: 'Central Fire & Rescue Station (Demo)',
    category: 'fire',
    city: 'Lahore',
    address: 'Ferozepur Road, Ichhra, Lahore',
    phone: '16',
    lat: 31.5268,
    lng: 74.3228,
    isDemo: true,
  },
  {
    id: 'POI-LHR-RESC-1',
    name: 'Rescue 1122 Liberty Hub (Demo)',
    category: 'rescue',
    city: 'Lahore',
    address: 'Liberty Chowk, Gulberg, Lahore',
    phone: '1122',
    lat: 31.5119,
    lng: 74.3414,
    isDemo: true,
  },
  // Karachi
  {
    id: 'POI-KHI-POL-1',
    name: 'Clifton Police Station (Demo)',
    category: 'police',
    city: 'Karachi',
    address: 'Block 5 Clifton, Karachi',
    phone: '15',
    lat: 24.8138,
    lng: 67.0299,
    isDemo: true,
  },
  {
    id: 'POI-KHI-HOSP-1',
    name: 'Jinnah Postgraduate Emergency (Demo)',
    category: 'hospital',
    city: 'Karachi',
    address: 'Rafiqui Shaheed Road, Karachi',
    phone: '1122',
    lat: 24.8525,
    lng: 67.0439,
    isDemo: true,
  },
  {
    id: 'POI-KHI-RESC-1',
    name: 'Edhi Ambulance Dispatch Hub (Demo)',
    category: 'rescue',
    city: 'Karachi',
    address: 'Saddar Corridor, Karachi',
    phone: '115',
    lat: 24.8615,
    lng: 67.0185,
    isDemo: true,
  },
  // Islamabad
  {
    id: 'POI-ISB-POL-1',
    name: 'Kohsar Police Station F-6 (Demo)',
    category: 'police',
    city: 'Islamabad',
    address: 'Sector F-6 Markaz, Islamabad',
    phone: '15',
    lat: 33.7294,
    lng: 73.0772,
    isDemo: true,
  },
  {
    id: 'POI-ISB-HOSP-1',
    name: 'PIMS Trauma & Emergency Center (Demo)',
    category: 'hospital',
    city: 'Islamabad',
    address: 'Sector G-8/3, Islamabad',
    phone: '1122',
    lat: 33.7026,
    lng: 73.0531,
    isDemo: true,
  },
  {
    id: 'POI-ISB-FIRE-1',
    name: 'CDA Fire Headquarters (Demo)',
    category: 'fire',
    city: 'Islamabad',
    address: 'Sector G-7/4, Islamabad',
    phone: '16',
    lat: 33.7082,
    lng: 73.0652,
    isDemo: true,
  },
];

function recordAudit(
  actor: { id: string; email: string; role: UserRole },
  action: string,
  targetType: string,
  targetId: string,
  details: string,
) {
  auditLogs.unshift({
    id: generateId('AUD'),
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    details,
    createdAt: nowIso(),
  });
  if (auditLogs.length > 250) {
    auditLogs.length = 250;
  }
}

function pushNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  isDemo = true,
) {
  notifications.unshift({
    id: generateId('NTF'),
    userId,
    type,
    title,
    message,
    read: false,
    isDemo,
    createdAt: nowIso(),
  });
}

function isPremiumMembership(userId: string): boolean {
  return memberships.get(userId)?.status === 'ACTIVE_PREMIUM_DEMO';
}

function toUserProfile(user: StoredUser): UserProfile {
  const membership: MembershipRecord = memberships.get(user.id) || {
    userId: user.id,
    planId: 'FREE',
    planName: 'SAFEORA FREE',
    amountPkr: 0,
    paymentType: 'FREE_FOREVER',
    status: 'NONE',
    isDemo: false,
  };
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    city: user.city,
    role: user.role,
    locationSharingEnabled: user.locationSharingEnabled,
    dataRetentionDays: user.dataRetentionDays,
    silentSosDefault: user.silentSosDefault,
    notifySafeCircleOnSos: user.notifySafeCircleOnSos,
    organizationId: user.organizationId,
    createdAt: user.createdAt,
    membership,
  };
}

function toPublicCamera(cam: StoredCamera): CameraRecord {
  const { privateStreamCredentialHash: _omit, ...safe } = cam;
  return safe;
}

// --- Seed Realistic Demo Ecosystem ---
function seedInitialData() {
  const demoPass = hashPassword('SafeoraDemo!2026');

  const demoUsers: Array<Omit<StoredUser, 'passwordHash' | 'salt'> & { activeMembership: boolean; ref?: string }> = [
    {
      id: 'USR-DEMO-MEMBER',
      fullName: 'Ayesha Siddiqui',
      email: 'member@safeora.demo',
      phone: '+92 300 5550142',
      city: 'Lahore',
      role: 'user',
      locationSharingEnabled: true,
      dataRetentionDays: 30,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt: '2026-12-10T09:15:00.000Z',
      activeMembership: true,
      ref: 'DEMO-TXN-88412',
    },
    {
      id: 'USR-DEMO-FREE',
      fullName: 'Bilal Mahmood',
      email: 'citizen@safeora.demo',
      phone: '+92 321 5550198',
      city: 'Lahore',
      role: 'user',
      locationSharingEnabled: false,
      dataRetentionDays: 14,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt: '2026-12-18T14:30:00.000Z',
      activeMembership: false,
    },
    {
      id: 'USR-DEMO-RESPONDER',
      fullName: 'Inspector Tariq Nadeem',
      email: 'responder@safeora.demo',
      phone: '+92 333 5550211',
      city: 'Lahore',
      role: 'responder',
      organizationId: 'ORG-RESCUE-1122',
      locationSharingEnabled: true,
      dataRetentionDays: 90,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt: '2026-11-28T08:00:00.000Z',
      activeMembership: true,
      ref: 'DEMO-ORG-PARTNER',
    },
    {
      id: 'USR-DEMO-ORGADMIN',
      fullName: 'Dr. Sana Farooq',
      email: 'orgadmin@safeora.demo',
      phone: '+92 301 5550290',
      city: 'Lahore',
      role: 'org_admin',
      organizationId: 'ORG-HOPE-FOUNDATION',
      locationSharingEnabled: true,
      dataRetentionDays: 90,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt: '2026-11-20T11:20:00.000Z',
      activeMembership: true,
      ref: 'DEMO-ORG-ADMIN',
    },
    {
      id: 'USR-DEMO-ADMIN',
      fullName: 'Zainab Qureshi',
      email: 'admin@safeora.demo',
      phone: '+92 300 5550999',
      city: 'Lahore',
      role: 'system_admin',
      locationSharingEnabled: true,
      dataRetentionDays: 90,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt: '2026-11-01T07:00:00.000Z',
      activeMembership: true,
      ref: 'DEMO-SYS-ADMIN',
    },
  ];

  for (const item of demoUsers) {
    const { activeMembership, ref, ...userFields } = item;
    users.set(userFields.id, {
      ...userFields,
      passwordHash: demoPass.hash,
      salt: demoPass.salt,
    });
    memberships.set(userFields.id, activeMembership
      ? {
          userId: userFields.id,
          planId: 'PROTECT',
          planName: 'SAFEORA PROTECT',
          amountPkr: 1000,
          paymentType: 'ONE_TIME_LIFETIME',
          status: 'ACTIVE_PREMIUM_DEMO',
          paymentMethod: 'Bank Transfer (Demo)',
          paymentReference: ref,
          activatedAt: userFields.createdAt,
          isDemo: true,
        }
      : {
          userId: userFields.id,
          planId: 'FREE',
          planName: 'SAFEORA FREE',
          amountPkr: 0,
          paymentType: 'FREE_FOREVER',
          status: 'ACTIVE_FREE',
          activatedAt: userFields.createdAt,
          isDemo: false,
        });
  }

  // Organizations
  const seededOrgs: OrganizationRecord[] = [
    {
      id: 'ORG-LHR-POLICE',
      name: 'Lahore Safe Patrol Division',
      type: 'Police',
      city: 'Lahore',
      address: 'Main Boulevard Gulberg III, Lahore',
      contactNumber: '15 (Demo Protocol)',
      verificationStatus: 'Verified Partner (Demo)',
      lat: 31.5112,
      lng: 74.3496,
      isDemo: true,
      createdAt: '2026-11-05T09:00:00.000Z',
    },
    {
      id: 'ORG-RESCUE-1122',
      name: 'Punjab Emergency Rescue Hub',
      type: 'Rescue Services',
      city: 'Lahore',
      address: 'Liberty Market Corridor, Lahore',
      contactNumber: '1122 (Demo Protocol)',
      verificationStatus: 'Verified Partner (Demo)',
      lat: 31.5119,
      lng: 74.3414,
      isDemo: true,
      createdAt: '2026-11-06T10:30:00.000Z',
    },
    {
      id: 'ORG-FIRE-CENTRAL',
      name: 'Central Metropolitan Fire Brigade',
      type: 'Fire Department',
      city: 'Lahore',
      address: 'Ferozepur Road, Lahore',
      contactNumber: '16 (Demo Protocol)',
      verificationStatus: 'Verified Partner (Demo)',
      lat: 31.5268,
      lng: 74.3228,
      isDemo: true,
      createdAt: '2026-11-08T12:00:00.000Z',
    },
    {
      id: 'ORG-HOPE-FOUNDATION',
      name: 'Al-Khidmat & Citizen Aid Foundation',
      type: 'Help Foundation',
      city: 'Lahore',
      address: 'Model Town Link Road, Lahore',
      contactNumber: '+92 42 555 0114',
      verificationStatus: 'Verified Partner (Demo)',
      lat: 31.4875,
      lng: 74.3168,
      isDemo: true,
      createdAt: '2026-11-12T15:00:00.000Z',
    },
    {
      id: 'ORG-AMBULANCE-NET',
      name: 'Rapid Care Ambulance Network',
      type: 'Ambulance',
      city: 'Lahore',
      address: 'Jail Road Medical Corridor, Lahore',
      contactNumber: '115 (Demo Protocol)',
      verificationStatus: 'Verified Partner (Demo)',
      lat: 31.5392,
      lng: 74.3338,
      isDemo: true,
      createdAt: '2026-11-15T08:45:00.000Z',
    },
    {
      id: 'ORG-DHA-COMMUNITY',
      name: 'Gulberg & DHA Community Safety Watch',
      type: 'Community Safety Team',
      city: 'Lahore',
      address: 'MM Alam Road Sector, Lahore',
      contactNumber: '+92 42 555 0189',
      verificationStatus: 'Pending Verification',
      lat: 31.5154,
      lng: 74.3519,
      isDemo: true,
      createdAt: '2026-12-20T11:00:00.000Z',
    },
  ];
  seededOrgs.forEach((org) => organizations.set(org.id, org));

  // Responders
  const seededResponders: ResponderRecord[] = [
    {
      id: 'RSP-01',
      name: 'Inspector Tariq Nadeem',
      organizationId: 'ORG-RESCUE-1122',
      organizationName: 'Punjab Emergency Rescue Hub',
      organizationType: 'Rescue Services',
      roleTitle: 'Rapid Rescue Lead',
      badgeCode: 'RSC-401',
      status: 'Available',
      city: 'Lahore',
      lat: 31.5138,
      lng: 74.3442,
      isDemo: true,
    },
    {
      id: 'RSP-02',
      name: 'Unit Alpha-4 Patrol',
      organizationId: 'ORG-LHR-POLICE',
      organizationName: 'Lahore Safe Patrol Division',
      organizationType: 'Police',
      roleTitle: 'Mobile Response Unit',
      badgeCode: 'POL-118',
      status: 'Available',
      city: 'Lahore',
      lat: 31.5091,
      lng: 74.3541,
      isDemo: true,
    },
    {
      id: 'RSP-03',
      name: 'Engine 07 Fire Squad',
      organizationId: 'ORG-FIRE-CENTRAL',
      organizationName: 'Central Metropolitan Fire Brigade',
      organizationType: 'Fire Department',
      roleTitle: 'Fire Suppression Team',
      badgeCode: 'FIR-207',
      status: 'Available',
      city: 'Lahore',
      lat: 31.5291,
      lng: 74.3261,
      isDemo: true,
    },
    {
      id: 'RSP-04',
      name: 'Medic Unit 14',
      organizationId: 'ORG-AMBULANCE-NET',
      organizationName: 'Rapid Care Ambulance Network',
      organizationType: 'Ambulance',
      roleTitle: 'Paramedic Trauma Team',
      badgeCode: 'AMB-314',
      status: 'En Route',
      city: 'Lahore',
      lat: 31.5345,
      lng: 74.3372,
      activeIncidentId: 'INC-2026-002',
      isDemo: true,
    },
    {
      id: 'RSP-05',
      name: 'Volunteer Field Coordinator Hamza',
      organizationId: 'ORG-HOPE-FOUNDATION',
      organizationName: 'Al-Khidmat & Citizen Aid Foundation',
      organizationType: 'Help Foundation',
      roleTitle: 'Community Relief Lead',
      badgeCode: 'HLP-509',
      status: 'Available',
      city: 'Lahore',
      lat: 31.4912,
      lng: 74.3211,
      isDemo: true,
    },
  ];
  seededResponders.forEach((r) => responders.set(r.id, r));

  // Authorized Cameras (with strict consent & privacy boundaries)
  const seededCameras: StoredCamera[] = [
    {
      id: 'CAM-LHR-01',
      ownerUserId: 'USR-DEMO-MEMBER',
      ownerName: 'Ayesha Siddiqui',
      name: 'Main Blvd Crossing Cam-01',
      locationLabel: 'Main Boulevard Gulberg Intersection, Lahore',
      city: 'Lahore',
      lat: 31.5158,
      lng: 74.3489,
      type: 'Traffic Intersection',
      consentConfirmed: true,
      authorizationScope: 'Owner Authorized',
      isPublicSafeZone: true,
      status: 'online',
      healthScore: 98,
      streamConfigured: true,
      maskedStreamRef: 'rtsp://•••.•••.12.44:554/stream01 (Encrypted Backend Relay)',
      simulatedFeedKey: 'traffic',
      isDemo: true,
      activityLogs: [
        {
          id: 'CLOG-1',
          timestamp: '2026-12-24T12:10:00.000Z',
          action: 'Consent & encryption handshake verified',
          actor: 'SAFEORA Camera Gateway',
        },
        {
          id: 'CLOG-2',
          timestamp: '2026-12-24T13:15:00.000Z',
          action: 'AI road safety analysis active (Demo Feed)',
          actor: 'AI Monitoring Engine',
        },
      ],
      createdAt: '2026-12-12T10:00:00.000Z',
    },
    {
      id: 'CAM-LHR-02',
      ownerUserId: 'USR-DEMO-ADMIN',
      ownerName: 'Civic Plaza Management',
      name: 'Liberty Civic Plaza North Cam',
      locationLabel: 'Liberty Commercial Plaza Walkway, Lahore',
      city: 'Lahore',
      lat: 31.5104,
      lng: 74.3422,
      type: 'Commercial Plaza',
      consentConfirmed: true,
      authorizationScope: 'Explicit Written Consent',
      isPublicSafeZone: true,
      status: 'online',
      healthScore: 96,
      streamConfigured: true,
      maskedStreamRef: 'rtsp://•••.•••.88.19:554/plaza-n (Encrypted Backend Relay)',
      simulatedFeedKey: 'plaza',
      isDemo: true,
      activityLogs: [
        {
          id: 'CLOG-3',
          timestamp: '2026-12-24T11:00:00.000Z',
          action: 'Authorized public zone camera online',
          actor: 'Plaza Security Admin',
        },
      ],
      createdAt: '2026-12-14T15:30:00.000Z',
    },
    {
      id: 'CAM-LHR-03',
      ownerUserId: 'USR-DEMO-MEMBER',
      ownerName: 'Ayesha Siddiqui',
      name: 'Model Town Residential Gate Cam',
      locationLabel: 'Private Residential Entrance (Location Masked Publicly)',
      city: 'Lahore',
      lat: 31.4864,
      lng: 74.3249,
      type: 'Community Entrance',
      consentConfirmed: true,
      authorizationScope: 'Owner Authorized',
      isPublicSafeZone: false,
      status: 'online',
      healthScore: 94,
      streamConfigured: true,
      maskedStreamRef: 'rtsp://•••.•••.41.09:554/gate-a (Private Owner Stream)',
      simulatedFeedKey: 'entrance',
      isDemo: true,
      activityLogs: [
        {
          id: 'CLOG-4',
          timestamp: '2026-12-24T10:05:00.000Z',
          action: 'Owner-only privacy mode enabled',
          actor: 'Ayesha Siddiqui',
        },
      ],
      createdAt: '2026-12-16T09:00:00.000Z',
    },
  ];
  seededCameras.forEach((c) => cameras.set(c.id, c));

  // Seeded Demo Incidents
  const seededIncidents: IncidentRecord[] = [
    {
      id: 'INC-2026-001',
      title: 'Possible Smoke Plume Near Commercial Plaza (Demo)',
      description:
        'AI monitoring detected a possible smoke anomaly near the north service corridor. Marked as a possible incident awaiting human operator review.',
      category: 'Fire',
      source: 'AI Camera Analysis (Demo)',
      cameraId: 'CAM-LHR-02',
      cameraName: 'Liberty Civic Plaza North Cam',
      lat: 31.5106,
      lng: 74.3426,
      locationLabel: 'Liberty Commercial Plaza North Corridor, Lahore',
      city: 'Lahore',
      confidence: 87,
      isAiPossibleIncident: true,
      isDemo: true,
      status: 'Under Review',
      priority: 'High',
      verificationStatus: 'Awaiting Review',
      evidenceRef: 'DEMO-CLIP-CAM02-1342',
      notes: [
        {
          id: 'NOTE-1',
          timestamp: '2026-12-24T13:32:00.000Z',
          author: 'AI Monitoring Engine',
          authorRole: 'System',
          text: 'Possible visual smoke pattern observed across 6 consecutive frames. Human verification required before any responder dispatch.',
        },
      ],
      timeline: [
        {
          id: 'TL-1',
          timestamp: '2026-12-24T13:30:00.000Z',
          stage: 'DETECT',
          title: 'Possible Fire / Smoke Event Detected (Demo)',
          description: 'Authorized camera CAM-LHR-02 flagged a possible smoke plume (87% demo confidence).',
          actor: 'SAFEORA AI Engine',
        },
        {
          id: 'TL-2',
          timestamp: '2026-12-24T13:31:00.000Z',
          stage: 'ALERT',
          title: 'Command Center Verification Queue Alerted',
          description: 'Incident routed to authorized operator dashboard for human review.',
          actor: 'SAFEORA Alert Router',
        },
      ],
      createdAt: '2026-12-24T13:30:00.000Z',
      updatedAt: '2026-12-24T13:32:00.000Z',
    },
    {
      id: 'INC-2026-002',
      title: 'Multi-Vehicle Minor Collision Report (Demo)',
      description:
        'Community safety report confirmed by authorized operator near Main Boulevard crossing. Demo ambulance unit en route for welfare check.',
      category: 'Accident',
      source: 'Community Safety Report',
      cameraId: 'CAM-LHR-01',
      cameraName: 'Main Blvd Crossing Cam-01',
      reportedByUserId: 'USR-DEMO-MEMBER',
      reportedByName: 'Ayesha Siddiqui',
      lat: 31.5162,
      lng: 74.3494,
      locationLabel: 'Main Boulevard Gulberg Crossing, Lahore',
      city: 'Lahore',
      confidence: 92,
      isAiPossibleIncident: false,
      isDemo: true,
      status: 'Responding',
      priority: 'High',
      verificationStatus: 'Verified by Operator',
      assignedResponderId: 'RSP-04',
      assignedResponderName: 'Medic Unit 14',
      assignedOrgId: 'ORG-AMBULANCE-NET',
      assignedOrgName: 'Rapid Care Ambulance Network',
      evidenceRef: 'DEMO-RPT-LHR-4410',
      notes: [
        {
          id: 'NOTE-2',
          timestamp: '2026-12-24T13:08:00.000Z',
          author: 'Inspector Tariq Nadeem',
          authorRole: 'Responder',
          text: 'Verified via authorized traffic camera angle. No major road blockage; demo medical check assigned.',
        },
      ],
      timeline: [
        {
          id: 'TL-3',
          timestamp: '2026-12-24T13:02:00.000Z',
          stage: 'DETECT',
          title: 'Road Accident Report Logged (Demo)',
          description: 'Submitted via SAFEORA community report near Main Boulevard.',
          actor: 'Ayesha Siddiqui',
        },
        {
          id: 'TL-4',
          timestamp: '2026-12-24T13:08:00.000Z',
          stage: 'VERIFY',
          title: 'Human Operator Verified Incident',
          description: 'Confirmed road collision with authorized intersection camera.',
          actor: 'Inspector Tariq Nadeem',
        },
        {
          id: 'TL-5',
          timestamp: '2026-12-24T13:10:00.000Z',
          stage: 'RESPOND',
          title: 'Responder Assigned — Medic Unit 14 (Demo)',
          description: 'Demo responder status updated to En Route.',
          actor: 'Command Center',
        },
      ],
      createdAt: '2026-12-24T13:02:00.000Z',
      updatedAt: '2026-12-24T13:10:00.000Z',
    },
    {
      id: 'INC-2026-003',
      title: 'Apparent Pedestrian Fall in Civic Plaza (Demo)',
      description:
        'AI monitoring flagged a possible fall in the pedestrian walkway. Operator verified and coordinated assistance; incident resolved.',
      category: 'Medical',
      source: 'AI Camera Analysis (Demo)',
      cameraId: 'CAM-LHR-02',
      cameraName: 'Liberty Civic Plaza North Cam',
      lat: 31.5095,
      lng: 74.3408,
      locationLabel: 'Liberty Plaza East Walkway, Lahore',
      city: 'Lahore',
      confidence: 81,
      isAiPossibleIncident: true,
      isDemo: true,
      status: 'Resolved',
      priority: 'Medium',
      verificationStatus: 'Verified by Operator',
      assignedResponderId: 'RSP-05',
      assignedResponderName: 'Volunteer Field Coordinator Hamza',
      assignedOrgId: 'ORG-HOPE-FOUNDATION',
      assignedOrgName: 'Al-Khidmat & Citizen Aid Foundation',
      evidenceRef: 'DEMO-CLIP-CAM02-1120',
      notes: [
        {
          id: 'NOTE-3',
          timestamp: '2026-12-24T11:45:00.000Z',
          author: 'Dr. Sana Farooq',
          authorRole: 'Org Admin',
          text: 'Community relief volunteer assisted citizen safely. Closed as resolved.',
        },
      ],
      timeline: [
        {
          id: 'TL-6',
          timestamp: '2026-12-24T11:18:00.000Z',
          stage: 'DETECT',
          title: 'Possible Fall Detected (Demo)',
          description: 'Flagged for human verification on authorized walkway camera.',
          actor: 'SAFEORA AI Engine',
        },
        {
          id: 'TL-7',
          timestamp: '2026-12-24T11:20:00.000Z',
          stage: 'VERIFY',
          title: 'Incident Verified by Operator',
          description: 'Confirmed pedestrian needed assistance.',
          actor: 'Dr. Sana Farooq',
        },
        {
          id: 'TL-8',
          timestamp: '2026-12-24T11:22:00.000Z',
          stage: 'RESPOND',
          title: 'Community Relief Team Dispatched (Demo)',
          description: 'Volunteer Field Coordinator Hamza responded on scene.',
          actor: 'Command Center',
        },
        {
          id: 'TL-9',
          timestamp: '2026-12-24T11:45:00.000Z',
          stage: 'PROTECT',
          title: 'Incident Resolved',
          description: 'Citizen assisted safely and area returned to normal status.',
          actor: 'Dr. Sana Farooq',
        },
      ],
      createdAt: '2026-12-24T11:18:00.000Z',
      updatedAt: '2026-12-24T11:45:00.000Z',
    },
  ];
  seededIncidents.forEach((inc) => incidents.set(inc.id, inc));

  // Safe Circle contacts for Demo Member
  const seededContacts: SafeCircleContact[] = [
    {
      id: 'CIR-01',
      userId: 'USR-DEMO-MEMBER',
      name: 'Hassan Siddiqui',
      relationship: 'Brother',
      phone: '+92 300 5550164',
      email: 'hassan.s@example.demo',
      notifyOnSos: true,
      shareLocationAllowed: true,
      lastSharedAt: '2026-12-24T12:40:00.000Z',
      createdAt: '2026-12-10T10:00:00.000Z',
    },
    {
      id: 'CIR-02',
      userId: 'USR-DEMO-MEMBER',
      name: 'Fatima Noor',
      relationship: 'Mother',
      phone: '+92 321 5550175',
      email: 'fatima.n@example.demo',
      notifyOnSos: true,
      shareLocationAllowed: true,
      createdAt: '2026-12-11T09:20:00.000Z',
    },
    {
      id: 'CIR-03',
      userId: 'USR-DEMO-MEMBER',
      name: 'Usman Raza',
      relationship: 'Trusted Neighbor',
      phone: '+92 333 5550188',
      email: 'usman.r@example.demo',
      notifyOnSos: true,
      shareLocationAllowed: false,
      createdAt: '2026-12-14T18:10:00.000Z',
    },
  ];
  seededContacts.forEach((c) => safeCircleContacts.set(c.id, c));

  // Initial Notifications
  pushNotification(
    'USR-DEMO-MEMBER',
    'Incident Update',
    'Possible Incident Under Review (Demo)',
    'AI monitoring flagged a possible smoke event at Liberty Civic Plaza North Corridor. Human verification is in progress.',
    true,
  );
  pushNotification(
    'USR-DEMO-MEMBER',
    'Membership',
    'SAFEORA PROTECT Active — Demo',
    'Your lifetime demo membership (PKR 1,000 demo reference) is active.',
    true,
  );
  pushNotification(
    'USR-DEMO-MEMBER',
    'Camera Status',
    'Authorized Camera Connected',
    'Main Blvd Crossing Cam-01 completed its encrypted gateway check.',
    true,
  );
  pushNotification(
    'USR-DEMO-ADMIN',
    'System',
    'Admin Command Center Ready (Demo)',
    'All role-based access rules, audit logging, and demo workflows are initialized.',
    true,
  );

  // Initial Audit Logs
  recordAudit(
    { id: 'USR-DEMO-ADMIN', email: 'admin@safeora.demo', role: 'system_admin' },
    'SYSTEM_INITIALIZED',
    'Platform',
    'SAFEORA-CORE',
    'Initialized SAFEORA AI Protection Network prototype in clearly labelled DEMO MODE.',
  );
  recordAudit(
    { id: 'USR-DEMO-MEMBER', email: 'member@safeora.demo', role: 'user' },
    'CAMERA_CONSENT_GRANTED',
    'Camera',
    'CAM-LHR-01',
    'Owner explicitly confirmed consent and authorization for Main Blvd Crossing Cam-01.',
  );
  recordAudit(
    { id: 'USR-DEMO-RESPONDER', email: 'responder@safeora.demo', role: 'responder' },
    'INCIDENT_VERIFIED',
    'Incident',
    'INC-2026-002',
    'Operator verified community road accident report and assigned demo responder RSP-04.',
  );
}

seedInitialData();

// --- Lightweight local JSON persistence for user accounts & membership plans ---
// Stores scrypt hashes + salts only (never plaintext passwords) so accounts and
// FREE/PREMIUM plans survive both logout/login and server restarts.
const PERSIST_DIR = path.resolve(process.cwd(), '.safeora-data');
const PERSIST_FILE = path.join(PERSIST_DIR, 'membership-store.json');

interface PersistedAccountPayload {
  users: StoredUser[];
  memberships: MembershipRecord[];
}

function loadPersistedAccounts() {
  try {
    if (!fs.existsSync(PERSIST_FILE)) return;
    const raw = fs.readFileSync(PERSIST_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAccountPayload>;
    if (Array.isArray(parsed.users)) {
      for (const u of parsed.users) {
        if (u && typeof u.id === 'string' && typeof u.email === 'string' && typeof u.passwordHash === 'string' && typeof u.salt === 'string') {
          users.set(u.id, u);
        }
      }
    }
    if (Array.isArray(parsed.memberships)) {
      for (const m of parsed.memberships) {
        if (m && typeof m.userId === 'string' && (m.status === 'NONE' || m.status === 'ACTIVE_FREE' || m.status === 'ACTIVE_PREMIUM_DEMO')) {
          memberships.set(m.userId, m);
        }
      }
    }
  } catch (err) {
    console.warn('SAFEORA persistence load skipped:', err instanceof Error ? err.message : 'unknown error');
  }
}

function savePersistedAccounts() {
  try {
    if (!fs.existsSync(PERSIST_DIR)) {
      fs.mkdirSync(PERSIST_DIR, { recursive: true });
    }
    const payload: PersistedAccountPayload = {
      users: Array.from(users.values()),
      memberships: Array.from(memberships.values()),
    };
    const tmpFile = `${PERSIST_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpFile, PERSIST_FILE);
  } catch (err) {
    console.warn('SAFEORA persistence save skipped:', err instanceof Error ? err.message : 'unknown error');
  }
}

loadPersistedAccounts();

// --- Helper: Session Auth Middleware ---
function getAuthFromHeader(req: Request): { user?: StoredUser; token?: string } {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return {};
  const token = header.slice(7).trim();
  const session = sessions.get(token);
  if (!session) return {};
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return {};
  }
  const user = users.get(session.userId);
  if (!user) return {};
  return { user, token };
}

function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const { user, token } = getAuthFromHeader(req);
  if (user) {
    req.user = user;
    req.authToken = token;
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { user, token } = getAuthFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function requireRole(allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. This action requires one of the following authorized roles: ${allowed.join(', ')}.`,
      });
      return;
    }
    next();
  };
}

function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    token,
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

// --- Gemini AI Safety Assistant (Optional Server-Side Live Key + Transparent Demo Fallback) ---
function hasLiveGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 15);
}

const geminiClient = hasLiveGeminiKey()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function generateDemoAssistantReply(message: string, userCity: string): string {
  const lower = message.toLowerCase();

  if (lower.includes('sos') || lower.includes('emergency') || lower.includes('help now') || lower.includes('danger')) {
    return `[DEMO ASSISTANT — NOT A LIVE AI MODEL OR EMERGENCY DISPATCH]

If you are in immediate danger right now, please call your local emergency services directly first:
• Police Emergency: 15 (Pakistan) / 911 or 112 (International)
• Rescue & Ambulance: 1122 or 115
• Fire Brigade: 16

How to use SAFEORA Emergency SOS (Always Free):
1. Open the Emergency SOS screen from the red SOS button in the top bar or sidebar.
2. Choose Standard SOS or Silent SOS (discreet mode).
3. Select the emergency category and optionally grant GPS location permission.
4. Trigger SOS to create a tracked Incident ID and alert your configured Safe Circle contacts (demo workflow).

Important: In this prototype, SOS does not automatically dispatch real police or ambulance units. Always contact official local responders directly in a real emergency.`;
  }

  if (lower.includes('fire') || lower.includes('smoke') || lower.includes('burn')) {
    return `[DEMO ASSISTANT — GENERAL SAFETY GUIDANCE]

General Fire & Smoke Precautions:
1. Move immediately to fresh air and evacuate the building using stairs — never elevators.
2. Stay low to the floor if smoke is present to reduce smoke inhalation.
3. Call local Fire & Rescue services directly (16 or 1122 in ${userCity}, or 911/112 internationally).
4. Once you are in a safe location, you can log a Fire report in SAFEORA Emergency SOS or Incidents so nearby authorized operators can review it in the demo network.`;
  }

  if (lower.includes('medical') || lower.includes('injured') || lower.includes('hurt') || lower.includes('faint') || lower.includes('accident')) {
    return `[DEMO ASSISTANT — GENERAL SAFETY GUIDANCE]

I cannot provide medical diagnoses or clinical treatment advice. For any medical injury or sudden distress:
1. Contact official emergency medical services immediately (1122 or 115 in ${userCity}, or 911/112 internationally).
2. Keep the area around the person safe from traffic or hazards, and do not move an injured person unless they are in immediate danger (such as fire).
3. Use SAFEORA's free Emergency SOS (Medical or Road Accident category) to record your location and notify your Safe Circle contacts.`;
  }

  if (lower.includes('cctv') || lower.includes('camera') || lower.includes('privacy')) {
    return `[DEMO ASSISTANT — SAFEORA CCTV NETWORK GUIDE]

How Authorized CCTV Cameras Work in SAFEORA:
• Consent First: You may only register cameras you own or have explicit written authorization to connect.
• Credential Security: Camera stream links and credentials are never exposed in frontend code.
• Privacy Masking: Private residential cameras are hidden from public map views and visible only to the owner and authorized safety operators.
• Instant Revocation: You can pause or revoke camera access at any time from the CCTV Network screen.

Note: All camera previews in this prototype are clearly labelled simulated demo feeds.`;
  }

  if (lower.includes('circle') || lower.includes('family') || lower.includes('location')) {
    return `[DEMO ASSISTANT — SAFE CIRCLE GUIDE]

Safe Circle lets you stay connected with family and trusted contacts on your own terms:
1. Open Safe Circle from the sidebar and add trusted contacts.
2. Control location sharing voluntarily — SAFEORA never silently tracks you.
3. Choose which contacts receive alerts when you trigger an SOS or send a voluntary check-in.
4. You can revoke location permission for any contact at any time.`;
  }

  if (lower.includes('member') || lower.includes('price') || lower.includes('1000') || lower.includes('pkr') || lower.includes('pay') || lower.includes('free') || lower.includes('plan')) {
    return `[DEMO ASSISTANT — SAFEORA PROTECTION PLANS]

• SAFEORA FREE (PKR 0 — FOREVER): Includes free account registration, Basic Safety Dashboard, Live Safety Map, Emergency SOS, Incident Reporting, Safe Circle basic features (up to 3 contacts), Emergency Information, Basic Incident History, and Community Safety Updates.
• SAFEORA PROTECT (PKR 1,000 — ONE-TIME LIFETIME): Everything in FREE plus Advanced AI Safety Dashboard & Analytics, Extended Incident History, Advanced Family Safety Tools (unlimited contacts), Premium Notifications, and Advanced Protection Features.
• Demo Prototype Flow: Visit the Membership page to continue with FREE (no payment ever requested) or test PREMIUM with a demo reference. DEMO PAYMENT — NO REAL MONEY RECEIVED.
• Always Free Rule: Emergency SOS, basic incident reporting, and emergency information are NEVER locked behind payment.`;
  }

  if (lower.includes('status') || lower.includes('incident') || lower.includes('verify') || lower.includes('workflow')) {
    return `[DEMO ASSISTANT — UNDERSTANDING INCIDENT STATUSES]

SAFEORA follows the DETECT → VERIFY → ALERT → RESPOND → PROTECT workflow:
• New / Under Review: A possible incident has been flagged by AI analysis or reported by a user and awaits human operator review.
• Verified: An authorized operator reviewed permitted evidence and confirmed the event.
• Assigned / Responding: A verified partner responder (demo) has accepted and is en route or on scene.
• Resolved: Assistance is complete and the incident is closed.
• Rejected / False Alarm: Human review confirmed no active emergency.

AI detections are always treated as POSSIBLE INCIDENTS until verified by a human operator.`;
  }

  return `[DEMO ASSISTANT — SAFEORA SAFETY GUIDE]

Hello! I am the SAFEORA Demo Safety Assistant (no live external AI API key is currently connected, so I provide verified offline guidance).

I can help you with:
• Triggering free Emergency SOS (Standard or Silent mode)
• General fire, road accident, or personal safety precautions
• Understanding how AI Monitoring and Human Verification work
• Managing Authorized CCTV Cameras and privacy controls
• Setting up your Safe Circle trusted contacts
• Choosing SAFEORA FREE (PKR 0 forever) or SAFEORA PROTECT (PKR 1,000 one-time lifetime demo)

Ask me about any of these topics, or remind yourself of local emergency lines in ${userCity}: Police 15 · Rescue 1122 · Ambulance 115 · Fire 16.`;
}

// --- Express App Setup ---
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (iframe-safe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Health & Public Emergency Info ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      platform: 'SAFEORA AI Protection Network',
      demoMode: true,
      liveAiConfigured: hasLiveGeminiKey(),
      timestamp: nowIso(),
    });
  });

  app.get('/api/public/emergency-info', (_req, res) => {
    res.json({
      isDemo: true,
      freeSosPolicy: 'Basic Emergency SOS and essential emergency information are always FREE for everyone.',
      emergencyNumbers: [
        { service: 'Police Emergency', number: '15', region: 'Pakistan (911 / 112 International)' },
        { service: 'Rescue & Emergency Medical', number: '1122', region: 'Pakistan' },
        { service: 'Ambulance Welfare Network', number: '115', region: 'Pakistan' },
        { service: 'Fire Brigade', number: '16', region: 'Pakistan' },
      ],
      disclaimer:
        'This SAFEORA prototype runs in DEMO MODE. Triggering SOS creates a demo incident and Safe Circle workflow, but does NOT automatically contact official police, fire, or ambulance dispatchers. In a real emergency, call local emergency services directly.',
    });
  });

  // --- Authentication Routes ---
  app.post('/api/auth/signup', (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 100);
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 32);
    const city = sanitizeText(req.body?.city, 60) || 'Lahore';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Password and confirm password do not match.' });
      return;
    }

    const exists = Array.from(users.values()).some((u) => u.email === email);
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const id = generateId('USR');
    const { hash, salt } = hashPassword(password);
    const createdAt = nowIso();
    const newUser: StoredUser = {
      id,
      fullName,
      email,
      phone,
      city,
      role: 'user',
      passwordHash: hash,
      salt,
      locationSharingEnabled: false,
      dataRetentionDays: 30,
      silentSosDefault: false,
      notifySafeCircleOnSos: true,
      createdAt,
    };

    users.set(id, newUser);
    memberships.set(id, {
      userId: id,
      planId: 'FREE',
      planName: 'SAFEORA FREE',
      amountPkr: 0,
      paymentType: 'FREE_FOREVER',
      status: 'NONE',
      isDemo: false,
    });
    savePersistedAccounts();

    pushNotification(
      id,
      'System',
      'Welcome to SAFEORA',
      'Your account is ready. Choose SAFEORA FREE (PKR 0 forever) or upgrade to SAFEORA PROTECT (PKR 1,000 lifetime demo). Emergency SOS is always free.',
      true,
    );
    recordAudit(
      { id, email, role: 'user' },
      'USER_REGISTERED',
      'User',
      id,
      `New citizen account registered in ${city}.`,
    );

    const token = createSession(id);
    res.status(201).json({
      token,
      user: toUserProfile(newUser),
      nextStep: 'membership',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please provide both email and password.' });
      return;
    }

    const found = Array.from(users.values()).find((u) => u.email === email);
    if (!found || !verifyPassword(password, found.passwordHash, found.salt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSession(found.id);
    const profile = toUserProfile(found);
    recordAudit(
      { id: found.id, email: found.email, role: found.role },
      'USER_LOGIN',
      'Session',
      found.id,
      'Authenticated successfully.',
    );

    res.json({
      token,
      user: profile,
      nextStep: profile.membership.status === 'NONE' ? 'membership' : 'dashboard',
    });
  });

  // Demo Judge Quick-Persona Sign-in (explicitly demo mode)
  app.post('/api/auth/demo-session', (req, res) => {
    const persona = sanitizeText(req.body?.persona, 40);
    const personaMap: Record<string, string> = {
      member: 'USR-DEMO-MEMBER',
      free_citizen: 'USR-DEMO-FREE',
      responder: 'USR-DEMO-RESPONDER',
      org_admin: 'USR-DEMO-ORGADMIN',
      system_admin: 'USR-DEMO-ADMIN',
    };
    const userId = personaMap[persona];
    if (!userId) {
      res.status(400).json({ error: 'Invalid demo persona selected.' });
      return;
    }
    const found = users.get(userId);
    if (!found) {
      res.status(404).json({ error: 'Demo persona unavailable.' });
      return;
    }
    const token = createSession(found.id);
    const profile = toUserProfile(found);
    recordAudit(
      { id: found.id, email: found.email, role: found.role },
      'DEMO_SESSION_STARTED',
      'Session',
      found.id,
      `Demo mode session started as ${found.role} (${found.fullName}).`,
    );
    res.json({
      token,
      user: profile,
      nextStep: profile.membership.status === 'NONE' ? 'membership' : 'dashboard',
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authToken) {
      sessions.delete(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: toUserProfile(req.user!) });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const found = Array.from(users.values()).find((u) => u.email === email);
    if (!found) {
      // Do not leak account existence in production message, but keep demo flow helpful
      res.json({
        ok: true,
        message: 'If an account matches this email, a password reset code has been generated.',
      });
      return;
    }

    const token = `RST-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    resetTokens.set(token, {
      token,
      userId: found.id,
      expiresAt: Date.now() + RESET_TTL_MS,
    });
    recordAudit(
      { id: found.id, email: found.email, role: found.role },
      'PASSWORD_RESET_REQUESTED',
      'User',
      found.id,
      'One-time demo password reset code issued.',
    );

    res.json({
      ok: true,
      message: 'Demo password reset code generated (valid 15 minutes).',
      demoResetCode: token,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const resetCode = sanitizeText(req.body?.resetCode, 40).toUpperCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!resetCode) {
      res.status(400).json({ error: 'Please enter your password reset code.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const record = resetTokens.get(resetCode);
    if (!record || Date.now() > record.expiresAt) {
      res.status(400).json({ error: 'Reset code is invalid or expired.' });
      return;
    }

    const user = users.get(record.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.salt = salt;
    resetTokens.delete(resetCode);
    savePersistedAccounts();

    // Revoke existing sessions for security
    for (const [tok, sess] of sessions.entries()) {
      if (sess.userId === user.id) sessions.delete(tok);
    }

    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'PASSWORD_RESET_COMPLETED',
      'User',
      user.id,
      'User password successfully reset and prior sessions revoked.',
    );

    res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
  });

  // --- Profile & Settings ---
  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
      user.fullName = sanitizeText(req.body.fullName, 100);
    }
    if (typeof req.body?.phone === 'string' && req.body.phone.trim().length >= 7) {
      user.phone = sanitizeText(req.body.phone, 32);
    }
    if (typeof req.body?.city === 'string' && req.body.city.trim().length >= 2) {
      user.city = sanitizeText(req.body.city, 60);
    }
    if (typeof req.body?.locationSharingEnabled === 'boolean') {
      user.locationSharingEnabled = req.body.locationSharingEnabled;
    }
    if (typeof req.body?.silentSosDefault === 'boolean') {
      user.silentSosDefault = req.body.silentSosDefault;
    }
    if (typeof req.body?.notifySafeCircleOnSos === 'boolean') {
      user.notifySafeCircleOnSos = req.body.notifySafeCircleOnSos;
    }
    if (typeof req.body?.dataRetentionDays === 'number') {
      const days = Math.max(7, Math.min(365, Math.round(req.body.dataRetentionDays)));
      user.dataRetentionDays = days;
    }

    savePersistedAccounts();
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'PROFILE_UPDATED',
      'User',
      user.id,
      'Updated profile and privacy settings.',
    );

    res.json({ user: toUserProfile(user) });
  });

  // --- Membership (FREE Forever + PREMIUM Lifetime Demo Flow) ---
  app.post('/api/membership/select-free', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const existing = memberships.get(user.id);

    // Never downgrade an existing Premium member or ask them to choose again
    if (existing?.status === 'ACTIVE_PREMIUM_DEMO') {
      res.json({
        membership: existing,
        user: toUserProfile(user),
        notice: 'Your SAFEORA PROTECT lifetime demo membership is already active.',
        alreadyPremium: true,
      });
      return;
    }

    const record: MembershipRecord = {
      userId: user.id,
      planId: 'FREE',
      planName: 'SAFEORA FREE',
      amountPkr: 0,
      paymentType: 'FREE_FOREVER',
      status: 'ACTIVE_FREE',
      activatedAt: existing?.status === 'ACTIVE_FREE' && existing.activatedAt ? existing.activatedAt : nowIso(),
      isDemo: false,
    };
    memberships.set(user.id, record);
    savePersistedAccounts();

    pushNotification(
      user.id,
      'Membership',
      'SAFEORA FREE Plan Active',
      'You have full free access to Emergency SOS, Live Safety Map, Incident Reporting, Basic Safe Circle, and Community Safety Updates. No payment required.',
      false,
    );
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'MEMBERSHIP_FREE_ACTIVATED',
      'Membership',
      user.id,
      'Activated SAFEORA FREE plan (PKR 0 forever). No payment requested.',
    );

    res.json({
      membership: record,
      user: toUserProfile(user),
      notice: 'SAFEORA FREE is now active — PKR 0 forever.',
    });
  });

  app.post('/api/membership/activate-demo', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const existing = memberships.get(user.id);

    // Do not force existing PREMIUM members to pay again
    if (existing?.status === 'ACTIVE_PREMIUM_DEMO') {
      res.json({
        membership: existing,
        user: toUserProfile(user),
        notice: 'PREMIUM ACTIVE — DEMO. Your lifetime membership is already active; no further payment is needed.',
        alreadyPremium: true,
      });
      return;
    }

    const paymentMethod = sanitizeText(req.body?.paymentMethod, 60);
    const paymentReference = sanitizeText(req.body?.paymentReference, 80);

    if (!paymentMethod) {
      res.status(400).json({ error: 'Please select a payment method.' });
      return;
    }
    if (!paymentReference || paymentReference.length < 3) {
      res.status(400).json({ error: 'Please enter a non-empty demo transaction/reference number (at least 3 characters).' });
      return;
    }

    const record: MembershipRecord = {
      userId: user.id,
      planId: 'PROTECT',
      planName: 'SAFEORA PROTECT',
      amountPkr: 1000,
      paymentType: 'ONE_TIME_LIFETIME',
      status: 'ACTIVE_PREMIUM_DEMO',
      paymentMethod,
      paymentReference,
      activatedAt: nowIso(),
      isDemo: true,
    };
    memberships.set(user.id, record);
    savePersistedAccounts();

    pushNotification(
      user.id,
      'Membership',
      'SAFEORA PROTECT Activated — DEMO',
      `PREMIUM ACTIVE — DEMO with reference ${paymentReference}. DEMO PAYMENT — NO REAL MONEY RECEIVED.`,
      true,
    );
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'MEMBERSHIP_DEMO_ACTIVATED',
      'Membership',
      user.id,
      `Activated SAFEORA PROTECT (PKR 1,000 lifetime demo) via ${paymentMethod} — Ref: ${paymentReference}. No real payment processed.`,
    );

    res.json({
      membership: record,
      user: toUserProfile(user),
      notice: 'DEMO PAYMENT — NO REAL MONEY RECEIVED.',
    });
  });

  // --- Map Overview (Respects Camera Privacy) ---
  app.get('/api/map/overview', optionalAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user;
    const isAuthorizedOperator = user && ['responder', 'org_admin', 'system_admin'].includes(user.role);

    const visibleCameras = Array.from(cameras.values())
      .filter((cam) => {
        if (cam.status === 'revoked') return false;
        if (cam.isPublicSafeZone) return true;
        if (user && cam.ownerUserId === user.id) return true;
        if (isAuthorizedOperator) return true;
        return false;
      })
      .map(toPublicCamera);

    const visibleIncidents = Array.from(incidents.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const visibleResponders = Array.from(responders.values());

    res.json({
      isDemo: true,
      cityCenters: CITY_CENTERS,
      emergencyPois,
      cameras: visibleCameras,
      incidents: visibleIncidents,
      responders: visibleResponders,
    });
  });

  // --- Emergency SOS (ALWAYS FREE — accessible even without paid membership or login!) ---
  app.post('/api/sos', optionalAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user;
    const categoryRaw = sanitizeText(req.body?.category, 40) as IncidentCategory;
    const allowedCategories: IncidentCategory[] = [
      'Medical',
      'Fire',
      'Accident',
      'Personal Safety',
      'Theft Report',
      'Property Safety',
      'Other',
    ];
    const category: IncidentCategory = allowedCategories.includes(categoryRaw) ? categoryRaw : 'Personal Safety';
    const description =
      sanitizeText(req.body?.description, 500) ||
      `Emergency SOS triggered (${category}). Immediate attention requested.`;
    const silentMode = Boolean(req.body?.silentMode);
    const city = sanitizeText(req.body?.city, 60) || user?.city || 'Lahore';
    const center = CITY_CENTERS[city] || CITY_CENTERS.Lahore;
    const lat = typeof req.body?.lat === 'number' && Number.isFinite(req.body.lat) ? req.body.lat : center.lat;
    const lng = typeof req.body?.lng === 'number' && Number.isFinite(req.body.lng) ? req.body.lng : center.lng;
    const locationLabel = sanitizeText(req.body?.locationLabel, 140) || `User GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    const evidenceNote = sanitizeText(req.body?.evidenceNote, 120);
    const shareLocation = req.body?.shareLocation !== false;

    const id = generateId('SOS');
    const createdAt = nowIso();

    const userContacts = user
      ? Array.from(safeCircleContacts.values()).filter((c) => c.userId === user.id && c.notifyOnSos)
      : [];

    const incident: IncidentRecord = {
      id,
      title: `${silentMode ? 'Silent ' : ''}Emergency SOS — ${category}`,
      description,
      category,
      source: 'Emergency SOS',
      reportedByUserId: user?.id,
      reportedByName: user?.fullName || 'Guest Citizen (Free SOS)',
      lat,
      lng,
      locationLabel: shareLocation ? locationLabel : 'Location Sharing Withheld by User',
      city,
      isAiPossibleIncident: false,
      isDemo: true,
      status: 'New',
      priority: 'Critical',
      verificationStatus: 'Awaiting Review',
      evidenceRef: evidenceNote || undefined,
      silentMode,
      notes: [],
      timeline: [
        {
          id: generateId('TL'),
          timestamp: createdAt,
          stage: 'DETECT',
          title: `${silentMode ? 'Silent ' : ''}Emergency SOS Activated`,
          description: `Free SOS incident created under category: ${category}.`,
          actor: user?.fullName || 'Guest Citizen',
        },
        {
          id: generateId('TL'),
          timestamp: createdAt,
          stage: 'ALERT',
          title: 'Safe Circle & Command Queue Notified (Demo)',
          description:
            userContacts.length > 0
              ? `Demo alert logged for ${userContacts.length} Safe Circle contact(s). Real dispatch is NOT connected.`
              : 'Incident logged in command queue. Call local emergency services directly for real emergencies.',
          actor: 'SAFEORA SOS Router',
        },
      ],
      createdAt,
      updatedAt: createdAt,
    };

    incidents.set(id, incident);

    if (user) {
      pushNotification(
        user.id,
        'SOS Alert',
        `SOS Logged (${id})`,
        `Your ${silentMode ? 'Silent ' : ''}SOS has been recorded. Call local emergency numbers (15 / 1122 / 115 / 16) directly for live dispatch.`,
        true,
      );
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'SOS_TRIGGERED',
        'Incident',
        id,
        `Triggered ${silentMode ? 'Silent ' : ''}SOS (${category}). Free SOS access enforced.`,
      );
    } else {
      recordAudit(
        { id: 'GUEST-SOS', email: 'guest@public', role: 'user' },
        'GUEST_SOS_TRIGGERED',
        'Incident',
        id,
        `Unauthenticated public Free SOS triggered (${category}).`,
      );
    }

    res.status(201).json({
      incident,
      notifiedContacts: userContacts.map((c) => ({ id: c.id, name: c.name, relationship: c.relationship })),
      officialDispatchConnected: false,
      directEmergencyInstructions:
        'DEMO MODE NOTICE: No official police, ambulance, or fire dispatch integration is connected in this prototype. Please call local emergency services directly right now (Police: 15, Rescue: 1122, Ambulance: 115, Fire: 16, or 911/112).',
    });
  });

  // --- Incidents & AI Monitoring ---
  app.get('/api/incidents', requireAuth, (_req, res) => {
    const list = Array.from(incidents.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    res.json({ incidents: list });
  });

  app.post('/api/incidents', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const title = sanitizeText(req.body?.title, 120);
    const description = sanitizeText(req.body?.description, 600);
    const category = (sanitizeText(req.body?.category, 40) || 'Other') as IncidentCategory;
    const priority = (sanitizeText(req.body?.priority, 20) || 'Medium') as IncidentPriority;
    const city = sanitizeText(req.body?.city, 60) || user.city || 'Lahore';
    const center = CITY_CENTERS[city] || CITY_CENTERS.Lahore;
    const locationLabel = sanitizeText(req.body?.locationLabel, 140) || `${city} District`;
    const lat = typeof req.body?.lat === 'number' ? req.body.lat : center.lat + (Math.random() - 0.5) * 0.025;
    const lng = typeof req.body?.lng === 'number' ? req.body.lng : center.lng + (Math.random() - 0.5) * 0.025;
    const evidenceRef = sanitizeText(req.body?.evidenceRef, 120);

    if (title.length < 4 || description.length < 8) {
      res.status(400).json({ error: 'Please provide a clear title and description of the safety report.' });
      return;
    }

    // Deduplication check: avoid identical report within 90 seconds
    const duplicate = Array.from(incidents.values()).find(
      (inc) =>
        inc.title.toLowerCase() === title.toLowerCase() &&
        inc.category === category &&
        Date.now() - new Date(inc.createdAt).getTime() < 90_000,
    );
    if (duplicate) {
      res.status(409).json({
        error: 'A matching incident was already recorded moments ago. Duplicate creation prevented.',
        existingIncidentId: duplicate.id,
      });
      return;
    }

    const id = generateId('INC');
    const createdAt = nowIso();
    const incident: IncidentRecord = {
      id,
      title,
      description,
      category,
      source: 'Community Safety Report',
      reportedByUserId: user.id,
      reportedByName: user.fullName,
      lat,
      lng,
      locationLabel,
      city,
      isAiPossibleIncident: false,
      isDemo: true,
      status: 'New',
      priority,
      verificationStatus: 'Awaiting Review',
      evidenceRef: evidenceRef || undefined,
      notes: [],
      timeline: [
        {
          id: generateId('TL'),
          timestamp: createdAt,
          stage: 'DETECT',
          title: 'Community Safety Report Submitted',
          description: `Logged by ${user.fullName} at ${locationLabel}.`,
          actor: user.fullName,
        },
      ],
      createdAt,
      updatedAt: createdAt,
    };
    incidents.set(id, incident);

    pushNotification(user.id, 'Incident Update', `Report Submitted (${id})`, `Your report "${title}" is queued for operator verification.`, true);
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'INCIDENT_CREATED',
      'Incident',
      id,
      `Created community safety incident: ${title}`,
    );

    res.status(201).json({ incident });
  });

  // Simulate an AI Possible Incident Detection (with deduplication & ethical phrasing)
  app.post('/api/incidents/ai-detect-demo', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const cameraId = sanitizeText(req.body?.cameraId, 40) || 'CAM-LHR-01';
    const eventType = sanitizeText(req.body?.eventType, 50) || 'Fire';
    const camera = cameras.get(cameraId) || Array.from(cameras.values())[0];

    if (!camera || camera.status === 'revoked') {
      res.status(400).json({ error: 'Selected authorized camera is unavailable or revoked.' });
      return;
    }

    const templates: Record<string, { title: string; category: IncidentCategory; priority: IncidentPriority; desc: string; conf: number }> = {
      Fire: {
        title: `Possible Fire or Smoke Detected — ${camera.name} (Demo)`,
        category: 'Fire',
        priority: 'Critical',
        desc: 'Simulated AI vision model observed possible smoke plume patterns near the authorized camera frame. Described as a POSSIBLE INCIDENT pending human operator review.',
        conf: 89,
      },
      Accident: {
        title: `Possible Road Accident Detected — ${camera.name} (Demo)`,
        category: 'Accident',
        priority: 'High',
        desc: 'Simulated AI traffic safety analysis detected sudden vehicle stop and debris signature. Pending authorized human operator verification.',
        conf: 84,
      },
      Medical: {
        title: `Possible Fall or Apparent Distress — ${camera.name} (Demo)`,
        category: 'Medical',
        priority: 'High',
        desc: 'Simulated posture anomaly suggests a possible fall or person requiring assistance. Human review required; no identity or intent inferred.',
        conf: 78,
      },
      'Property Safety': {
        title: `Possible Perimeter Intrusion Event — ${camera.name} (Demo)`,
        category: 'Property Safety',
        priority: 'Medium',
        desc: 'Simulated boundary crossing observed outside scheduled hours on an owner-authorized camera. Flagged as a possible safety event for human verification only.',
        conf: 82,
      },
    };

    const chosen = templates[eventType] || templates.Fire;

    // Duplicate prevention: do not spam identical active AI incident on same camera within 20 seconds
    const existingRecent = Array.from(incidents.values()).find(
      (inc) =>
        inc.cameraId === camera.id &&
        inc.category === chosen.category &&
        inc.status === 'New' &&
        Date.now() - new Date(inc.createdAt).getTime() < 20_000,
    );
    if (existingRecent) {
      res.json({
        incident: existingRecent,
        deduplicated: true,
        message: 'Duplicate AI detection suppressed; returning active incident awaiting review.',
      });
      return;
    }

    const id = generateId('AI');
    const createdAt = nowIso();
    const incident: IncidentRecord = {
      id,
      title: chosen.title,
      description: chosen.desc,
      category: chosen.category,
      source: 'AI Camera Analysis (Demo)',
      cameraId: camera.id,
      cameraName: camera.name,
      lat: camera.lat + (Math.random() - 0.5) * 0.002,
      lng: camera.lng + (Math.random() - 0.5) * 0.002,
      locationLabel: camera.locationLabel,
      city: camera.city,
      confidence: chosen.conf,
      isAiPossibleIncident: true,
      isDemo: true,
      status: 'New',
      priority: chosen.priority,
      verificationStatus: 'Awaiting Review',
      evidenceRef: `DEMO-SNAP-${camera.id}-${Date.now().toString().slice(-4)}`,
      notes: [],
      timeline: [
        {
          id: generateId('TL'),
          timestamp: createdAt,
          stage: 'DETECT',
          title: `AI Possible Incident Flagged (${chosen.conf}% Demo Confidence)`,
          description: `Generated from authorized camera ${camera.name}. Never treated as confirmed fact without human review.`,
          actor: 'SAFEORA AI Engine (Demo)',
        },
        {
          id: generateId('TL'),
          timestamp: createdAt,
          stage: 'ALERT',
          title: 'Alert Sent to Command Center',
          description: 'Awaiting authorized human verification.',
          actor: 'SAFEORA Alert Router',
        },
      ],
      createdAt,
      updatedAt: createdAt,
    };

    incidents.set(id, incident);
    camera.activityLogs.unshift({
      id: generateId('CLOG'),
      timestamp: createdAt,
      action: `Demo AI possible incident flagged (${id})`,
      actor: 'SAFEORA AI Engine',
    });

    pushNotification(
      user.id,
      'Incident Update',
      `Possible ${chosen.category} Incident (${id})`,
      `AI analysis flagged a possible event on ${camera.name}. Review and verify in AI Monitoring.`,
      true,
    );
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'AI_DEMO_DETECTION_CREATED',
      'Incident',
      id,
      `Simulated AI possible incident created from ${camera.id}.`,
    );

    res.status(201).json({ incident, deduplicated: false });
  });

  // Operator Verification (Confirm, Unverified, Reject False Alarm)
  app.patch(
    '/api/incidents/:id/verify',
    requireAuth,
    requireRole(['responder', 'org_admin', 'system_admin']),
    (req: AuthenticatedRequest, res) => {
      const user = req.user!;
      const incident = incidents.get(req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }

      const decision = sanitizeText(req.body?.decision, 30);
      const noteText = sanitizeText(req.body?.note, 400);
      const ts = nowIso();

      if (decision === 'confirm') {
        incident.verificationStatus = 'Verified by Operator';
        incident.status = 'Verified';
        incident.timeline.push({
          id: generateId('TL'),
          timestamp: ts,
          stage: 'VERIFY',
          title: 'Verified by Authorized Operator',
          description: noteText || 'Permitted evidence reviewed and incident confirmed for response coordination.',
          actor: user.fullName,
        });
      } else if (decision === 'unverified') {
        incident.verificationStatus = 'Unverified';
        incident.status = 'Under Review';
        incident.timeline.push({
          id: generateId('TL'),
          timestamp: ts,
          stage: 'VERIFY',
          title: 'Marked Unverified — Additional Review Needed',
          description: noteText || 'Operator requested further verification before taking action.',
          actor: user.fullName,
        });
      } else if (decision === 'reject') {
        incident.verificationStatus = 'Rejected / False Alarm';
        incident.status = 'Rejected / False Alarm';
        incident.timeline.push({
          id: generateId('TL'),
          timestamp: ts,
          stage: 'VERIFY',
          title: 'Rejected as False Alarm',
          description: noteText || 'Human verification confirmed no active public safety emergency.',
          actor: user.fullName,
        });
      } else {
        res.status(400).json({ error: 'Decision must be confirm, unverified, or reject.' });
        return;
      }

      if (noteText) {
        incident.notes.push({
          id: generateId('NOTE'),
          timestamp: ts,
          author: user.fullName,
          authorRole: user.role,
          text: noteText,
        });
      }
      incident.updatedAt = ts;

      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        `INCIDENT_VERIFY_${decision.toUpperCase()}`,
        'Incident',
        incident.id,
        `Verification status updated to ${incident.verificationStatus}.`,
      );

      res.json({ incident });
    },
  );

  // Assign Responder (Demo Protocol)
  app.post(
    '/api/incidents/:id/assign',
    requireAuth,
    requireRole(['responder', 'org_admin', 'system_admin']),
    (req: AuthenticatedRequest, res) => {
      const user = req.user!;
      const incident = incidents.get(req.params.id);
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }
      const responderId = sanitizeText(req.body?.responderId, 40);
      const responder = responders.get(responderId);
      if (!responder) {
        res.status(404).json({ error: 'Responder not found.' });
        return;
      }

      const ts = nowIso();
      incident.assignedResponderId = responder.id;
      incident.assignedResponderName = responder.name;
      incident.assignedOrgId = responder.organizationId;
      incident.assignedOrgName = responder.organizationName;
      incident.status = 'Assigned';
      incident.updatedAt = ts;
      incident.timeline.push({
        id: generateId('TL'),
        timestamp: ts,
        stage: 'RESPOND',
        title: `Responder Assigned — ${responder.name} (Demo)`,
        description: `Assigned via ${responder.organizationName}. Demo coordination workflow only.`,
        actor: user.fullName,
      });

      responder.status = 'En Route';
      responder.activeIncidentId = incident.id;

      pushNotification(
        user.id,
        'Responder Update',
        `Responder Assigned (${incident.id})`,
        `${responder.name} (${responder.organizationName}) assigned in demo workflow.`,
        true,
      );
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'RESPONDER_ASSIGNED_DEMO',
        'Incident',
        incident.id,
        `Assigned demo responder ${responder.id} (${responder.name}).`,
      );

      res.json({ incident, responder });
    },
  );

  // Update Incident Status (e.g. Responding, Resolved, Cancelled)
  app.patch('/api/incidents/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const incident = incidents.get(req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const isOwner = incident.reportedByUserId === user.id;
    const isOperator = ['responder', 'org_admin', 'system_admin'].includes(user.role);
    if (!isOwner && !isOperator) {
      res.status(403).json({ error: 'You are not authorized to modify this incident.' });
      return;
    }

    const nextStatus = sanitizeText(req.body?.status, 40) as IncidentStatus;
    const validStatuses: IncidentStatus[] = [
      'New',
      'Under Review',
      'Verified',
      'Assigned',
      'Responding',
      'Resolved',
      'Rejected / False Alarm',
    ];
    if (!validStatuses.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid incident status.' });
      return;
    }

    const noteText = sanitizeText(req.body?.note, 400);
    const ts = nowIso();
    incident.status = nextStatus;
    incident.updatedAt = ts;

    if (nextStatus === 'Resolved' && incident.assignedResponderId) {
      const resp = responders.get(incident.assignedResponderId);
      if (resp) {
        resp.status = 'Available';
        resp.activeIncidentId = undefined;
      }
    } else if (nextStatus === 'Responding' && incident.assignedResponderId) {
      const resp = responders.get(incident.assignedResponderId);
      if (resp) {
        resp.status = 'On Scene';
      }
    }

    incident.timeline.push({
      id: generateId('TL'),
      timestamp: ts,
      stage: nextStatus === 'Resolved' ? 'PROTECT' : 'RESPOND',
      title: `Status Updated to ${nextStatus}`,
      description: noteText || `Incident status transitioned to ${nextStatus}.`,
      actor: user.fullName,
    });

    if (noteText) {
      incident.notes.push({
        id: generateId('NOTE'),
        timestamp: ts,
        author: user.fullName,
        authorRole: user.role,
        text: noteText,
      });
    }

    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'INCIDENT_STATUS_UPDATED',
      'Incident',
      incident.id,
      `Incident status changed to ${nextStatus}.`,
    );

    res.json({ incident });
  });

  app.post('/api/incidents/:id/notes', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const incident = incidents.get(req.params.id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }
    const text = sanitizeText(req.body?.text, 500);
    if (text.length < 2) {
      res.status(400).json({ error: 'Note cannot be empty.' });
      return;
    }
    const ts = nowIso();
    incident.notes.push({
      id: generateId('NOTE'),
      timestamp: ts,
      author: user.fullName,
      authorRole: user.role,
      text,
    });
    incident.updatedAt = ts;
    res.json({ incident });
  });

  // --- Guided Judges Interactive Demo Scenario (DETECT -> VERIFY -> ALERT -> RESPOND -> PROTECT) ---
  app.post('/api/demo/scenario/step', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const step = Number(req.body?.step);
    const incidentId = sanitizeText(req.body?.incidentId, 40);
    const ts = nowIso();

    if (step === 1) {
      // Step 1: AI Detection & Incident Creation + Map Marker + Command Alert
      const id = generateId('DEMO');
      const cam = cameras.get('CAM-LHR-01')!;
      const inc: IncidentRecord = {
        id,
        title: 'Judge Demo: Possible Road Collision & Smoke — Main Blvd (Demo)',
        description:
          'Interactive Demo Scenario: Authorized camera CAM-LHR-01 detected a possible road incident and smoke signature. Marked as a POSSIBLE INCIDENT awaiting human verification.',
        category: 'Accident',
        source: 'AI Camera Analysis (Demo)',
        cameraId: cam.id,
        cameraName: cam.name,
        lat: 31.5174,
        lng: 74.3468,
        locationLabel: 'Main Boulevard Gulberg Sector, Lahore (Demo Pin)',
        city: 'Lahore',
        confidence: 91,
        isAiPossibleIncident: true,
        isDemo: true,
        status: 'New',
        priority: 'Critical',
        verificationStatus: 'Awaiting Review',
        evidenceRef: `DEMO-JUDGE-CLIP-${id}`,
        notes: [
          {
            id: generateId('NOTE'),
            timestamp: ts,
            author: 'SAFEORA AI Engine (Demo)',
            authorRole: 'System',
            text: 'Possible road collision & smoke detected (91% demo confidence). Sent to authorized operator queue.',
          },
        ],
        timeline: [
          {
            id: generateId('TL'),
            timestamp: ts,
            stage: 'DETECT',
            title: '1. Possible Incident Detected on Authorized Camera (Demo)',
            description: 'AI monitoring flagged a possible traffic collision near Main Blvd Crossing Cam-01.',
            actor: 'SAFEORA AI Engine (Demo)',
          },
          {
            id: generateId('TL'),
            timestamp: ts,
            stage: 'ALERT',
            title: '2. Command Center Alert Generated',
            description: 'Incident record created and pinned to the live safety map for operator review.',
            actor: 'SAFEORA Alert Router',
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      };
      incidents.set(id, inc);
      pushNotification(
        user.id,
        'Incident Update',
        `Demo Scenario Started (${id})`,
        'A possible incident appeared on the map and command queue for human verification.',
        true,
      );
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'JUDGE_DEMO_STEP_1_DETECT',
        'Incident',
        id,
        'Started interactive judge demo scenario: AI possible incident generated.',
      );
      res.status(201).json({ incident: inc, stageSummary: 'DETECT & ALERT complete — awaiting human verification.' });
      return;
    }

    const inc = incidents.get(incidentId);
    if (!inc) {
      res.status(404).json({ error: 'Demo incident not found. Start Step 1 first.' });
      return;
    }

    if (step === 2) {
      // Step 2: Human Operator Reviews & Verifies
      inc.verificationStatus = 'Verified by Operator';
      inc.status = 'Verified';
      inc.updatedAt = ts;
      inc.timeline.push({
        id: generateId('TL'),
        timestamp: ts,
        stage: 'VERIFY',
        title: '3. Human Operator Reviewed & Verified Incident',
        description: 'Authorized operator reviewed permitted camera evidence and confirmed the event.',
        actor: `${user.fullName} (Demo Operator)`,
      });
      inc.notes.push({
        id: generateId('NOTE'),
        timestamp: ts,
        author: user.fullName,
        authorRole: 'Operator (Demo)',
        text: 'Evidence reviewed. Incident confirmed. Preparing authorized rescue team assignment.',
      });
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'JUDGE_DEMO_STEP_2_VERIFY',
        'Incident',
        inc.id,
        'Demo incident verified by human operator.',
      );
      res.json({ incident: inc, stageSummary: 'VERIFY complete — ready for responder assignment.' });
      return;
    }

    if (step === 3) {
      // Step 3: Assign Responder & Update Responder Status
      const resp = responders.get('RSP-01') || Array.from(responders.values())[0];
      inc.assignedResponderId = resp.id;
      inc.assignedResponderName = resp.name;
      inc.assignedOrgId = resp.organizationId;
      inc.assignedOrgName = resp.organizationName;
      inc.status = 'Responding';
      inc.updatedAt = ts;
      resp.status = 'On Scene';
      resp.activeIncidentId = inc.id;
      inc.timeline.push({
        id: generateId('TL'),
        timestamp: ts,
        stage: 'RESPOND',
        title: `4. Responder Assigned & En Route / On Scene — ${resp.name} (Demo)`,
        description: `${resp.organizationName} accepted assignment. Responder status transitioned to On Scene (Demo).`,
        actor: 'SAFEORA Dispatch Coordinator (Demo)',
      });
      pushNotification(
        user.id,
        'Responder Update',
        `Demo Responder On Scene (${inc.id})`,
        `${resp.name} status updated to On Scene for ${inc.locationLabel}.`,
        true,
      );
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'JUDGE_DEMO_STEP_3_RESPOND',
        'Incident',
        inc.id,
        `Assigned ${resp.name} and updated responder status in demo scenario.`,
      );
      res.json({ incident: inc, responder: resp, stageSummary: 'RESPOND active — responder is on scene (Demo).' });
      return;
    }

    if (step === 4) {
      // Step 4: Resolve & Complete Timeline
      inc.status = 'Resolved';
      inc.updatedAt = ts;
      if (inc.assignedResponderId) {
        const resp = responders.get(inc.assignedResponderId);
        if (resp) {
          resp.status = 'Available';
          resp.activeIncidentId = undefined;
        }
      }
      inc.timeline.push({
        id: generateId('TL'),
        timestamp: ts,
        stage: 'PROTECT',
        title: '5. Incident Resolved — Community Protected',
        description: 'Demo emergency resolved safely. Complete DETECT → VERIFY → ALERT → RESPOND → PROTECT audit trail archived.',
        actor: user.fullName,
      });
      pushNotification(
        user.id,
        'Incident Update',
        `Demo Scenario Resolved (${inc.id})`,
        'All 5 stages of the SAFEORA protection workflow are complete.',
        true,
      );
      recordAudit(
        { id: user.id, email: user.email, role: user.role },
        'JUDGE_DEMO_STEP_4_PROTECT',
        'Incident',
        inc.id,
        'Judge demo scenario completed and resolved.',
      );
      res.json({ incident: inc, stageSummary: 'PROTECT complete — full timeline verified.' });
      return;
    }

    res.status(400).json({ error: 'Invalid demo scenario step (expected 1–4).' });
  });

  // --- CCTV Camera Network ---
  app.get('/api/cameras', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const isAdminOrOp = ['responder', 'org_admin', 'system_admin'].includes(user.role);

    const list = Array.from(cameras.values())
      .filter((cam) => isAdminOrOp || cam.ownerUserId === user.id || cam.isPublicSafeZone)
      .map(toPublicCamera);

    res.json({ cameras: list });
  });

  app.post('/api/cameras', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const name = sanitizeText(req.body?.name, 80);
    const locationLabel = sanitizeText(req.body?.locationLabel, 140);
    const city = sanitizeText(req.body?.city, 60) || user.city || 'Lahore';
    const type = sanitizeText(req.body?.type, 40) as CameraRecord['type'];
    const ownerName = sanitizeText(req.body?.ownerName, 80) || user.fullName;
    const consentConfirmed = Boolean(req.body?.consentConfirmed);
    const authorizationScope =
      req.body?.authorizationScope === 'Explicit Written Consent'
        ? 'Explicit Written Consent'
        : 'Owner Authorized';
    const isPublicSafeZone = Boolean(req.body?.isPublicSafeZone);
    const streamReference = sanitizeText(req.body?.streamReference, 200);
    const feedChoice = sanitizeText(req.body?.simulatedFeedKey, 20);
    const simulatedFeedKey: CameraRecord['simulatedFeedKey'] =
      feedChoice === 'plaza' || feedChoice === 'entrance' ? feedChoice : 'traffic';

    if (!consentConfirmed) {
      res.status(400).json({
        error: 'Explicit owner consent and authorization confirmation is mandatory before registering any camera.',
      });
      return;
    }
    if (name.length < 3 || locationLabel.length < 3) {
      res.status(400).json({ error: 'Camera name and location are required.' });
      return;
    }

    const center = CITY_CENTERS[city] || CITY_CENTERS.Lahore;
    const lat = typeof req.body?.lat === 'number' ? req.body.lat : center.lat + (Math.random() - 0.5) * 0.025;
    const lng = typeof req.body?.lng === 'number' ? req.body.lng : center.lng + (Math.random() - 0.5) * 0.025;

    const id = generateId('CAM');
    const createdAt = nowIso();
    // Never store raw RTSP creds in client payload; hash server-side only
    const privateHash = streamReference
      ? crypto.createHash('sha256').update(streamReference).digest('hex')
      : undefined;

    const newCam: StoredCamera = {
      id,
      ownerUserId: user.id,
      ownerName,
      name,
      locationLabel: isPublicSafeZone ? locationLabel : `${locationLabel} (Private — Masked Publicly)`,
      city,
      lat,
      lng,
      type: type || 'Community Entrance',
      consentConfirmed: true,
      authorizationScope,
      isPublicSafeZone,
      status: 'online',
      healthScore: 99,
      streamConfigured: Boolean(streamReference),
      maskedStreamRef: streamReference
        ? 'Encrypted Backend Relay (Credentials Hidden)'
        : 'Simulated Demo Feed (No Live RTSP Connected)',
      simulatedFeedKey,
      isDemo: true,
      privateStreamCredentialHash: privateHash,
      activityLogs: [
        {
          id: generateId('CLOG'),
          timestamp: createdAt,
          action: `Camera registered with ${authorizationScope} confirmation`,
          actor: user.fullName,
        },
      ],
      createdAt,
    };

    cameras.set(id, newCam);
    pushNotification(
      user.id,
      'Camera Status',
      `Camera Registered (${name})`,
      'Your authorized camera has been added with encrypted backend-only stream handling.',
      true,
    );
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'CAMERA_REGISTERED',
      'Camera',
      id,
      `Registered authorized camera "${name}" (${authorizationScope}).`,
    );

    res.status(201).json({ camera: toPublicCamera(newCam) });
  });

  app.patch('/api/cameras/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const cam = cameras.get(req.params.id);
    if (!cam) {
      res.status(404).json({ error: 'Camera not found.' });
      return;
    }
    if (cam.ownerUserId !== user.id && user.role !== 'system_admin') {
      res.status(403).json({ error: 'Only the camera owner or a System Admin can change camera status.' });
      return;
    }
    const nextStatus = sanitizeText(req.body?.status, 20);
    if (nextStatus !== 'online' && nextStatus !== 'offline') {
      res.status(400).json({ error: 'Status must be online or offline.' });
      return;
    }
    cam.status = nextStatus;
    cam.healthScore = nextStatus === 'online' ? 97 : 0;
    cam.activityLogs.unshift({
      id: generateId('CLOG'),
      timestamp: nowIso(),
      action: `Camera status changed to ${nextStatus}`,
      actor: user.fullName,
    });
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'CAMERA_STATUS_CHANGED',
      'Camera',
      cam.id,
      `Camera "${cam.name}" set to ${nextStatus}.`,
    );
    res.json({ camera: toPublicCamera(cam) });
  });

  app.post('/api/cameras/:id/revoke', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const cam = cameras.get(req.params.id);
    if (!cam) {
      res.status(404).json({ error: 'Camera not found.' });
      return;
    }
    if (cam.ownerUserId !== user.id && user.role !== 'system_admin') {
      res.status(403).json({ error: 'Only the camera owner or System Admin can revoke camera access.' });
      return;
    }
    cam.status = 'revoked';
    cam.consentConfirmed = false;
    cam.healthScore = 0;
    cam.privateStreamCredentialHash = undefined;
    cam.maskedStreamRef = 'Access Revoked — Stream Disconnected';
    cam.activityLogs.unshift({
      id: generateId('CLOG'),
      timestamp: nowIso(),
      action: 'Camera access permanently revoked by owner/admin',
      actor: user.fullName,
    });
    pushNotification(user.id, 'Camera Status', `Camera Access Revoked (${cam.name})`, 'All monitoring access for this camera has been disconnected.', true);
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'CAMERA_ACCESS_REVOKED',
      'Camera',
      cam.id,
      `Revoked authorization and disconnected stream for "${cam.name}".`,
    );
    res.json({ camera: toPublicCamera(cam) });
  });

  // --- Safe Circle ---
  const FREE_SAFE_CIRCLE_LIMIT = 3;

  app.get('/api/safe-circle', requireAuth, (req: AuthenticatedRequest, res) => {
    const isPremium = isPremiumMembership(req.user!.id);
    const contacts = Array.from(safeCircleContacts.values()).filter((c) => c.userId === req.user!.id);
    res.json({
      contacts,
      locationSharingEnabled: req.user!.locationSharingEnabled,
      maxContacts: isPremium ? null : FREE_SAFE_CIRCLE_LIMIT,
      isPremium,
    });
  });

  app.post('/api/safe-circle', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const isPremium = isPremiumMembership(user.id);
    const existingCount = Array.from(safeCircleContacts.values()).filter((c) => c.userId === user.id).length;

    if (!isPremium && existingCount >= FREE_SAFE_CIRCLE_LIMIT) {
      res.status(403).json({
        error: `SAFEORA FREE includes up to ${FREE_SAFE_CIRCLE_LIMIT} trusted Safe Circle contacts. Upgrade to SAFEORA PROTECT for unlimited contacts and advanced family safety tools.`,
      });
      return;
    }

    const name = sanitizeText(req.body?.name, 80);
    const relationship = sanitizeText(req.body?.relationship, 40) || 'Trusted Contact';
    const phone = sanitizeText(req.body?.phone, 32);
    const email = sanitizeText(req.body?.email, 120);
    const notifyOnSos = req.body?.notifyOnSos !== false;
    const shareLocationAllowed = Boolean(req.body?.shareLocationAllowed);

    if (name.length < 2 || phone.length < 7) {
      res.status(400).json({ error: 'Please provide contact name and phone number.' });
      return;
    }

    const id = generateId('CIR');
    const contact: SafeCircleContact = {
      id,
      userId: user.id,
      name,
      relationship,
      phone,
      email,
      notifyOnSos,
      shareLocationAllowed,
      createdAt: nowIso(),
    };
    safeCircleContacts.set(id, contact);
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'SAFE_CIRCLE_CONTACT_ADDED',
      'SafeCircle',
      id,
      `Added trusted contact ${name} (${relationship}).`,
    );
    res.status(201).json({ contact });
  });

  app.patch('/api/safe-circle/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const contact = safeCircleContacts.get(req.params.id);
    if (!contact || contact.userId !== user.id) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    if (typeof req.body?.notifyOnSos === 'boolean') contact.notifyOnSos = req.body.notifyOnSos;
    if (typeof req.body?.shareLocationAllowed === 'boolean') contact.shareLocationAllowed = req.body.shareLocationAllowed;
    res.json({ contact });
  });

  app.delete('/api/safe-circle/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const contact = safeCircleContacts.get(req.params.id);
    if (!contact || contact.userId !== user.id) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }
    safeCircleContacts.delete(contact.id);
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'SAFE_CIRCLE_CONTACT_REMOVED',
      'SafeCircle',
      contact.id,
      `Removed trusted contact ${contact.name}.`,
    );
    res.json({ ok: true });
  });

  app.post('/api/safe-circle/share-location', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const ts = nowIso();
    const sharedWith: string[] = [];
    for (const c of safeCircleContacts.values()) {
      if (c.userId === user.id && c.shareLocationAllowed) {
        c.lastSharedAt = ts;
        sharedWith.push(c.name);
      }
    }
    if (sharedWith.length === 0) {
      res.status(400).json({
        error: 'Enable location sharing permission for at least one Safe Circle contact first.',
      });
      return;
    }
    pushNotification(
      user.id,
      'Safe Circle',
      'Voluntary Location Check-In Shared (Demo)',
      `Shared voluntary location check-in with: ${sharedWith.join(', ')}.`,
      true,
    );
    res.json({ ok: true, sharedWith, timestamp: ts });
  });

  app.post('/api/safe-circle/alert', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const message = sanitizeText(req.body?.message, 240) || 'I need you to check in with me right now.';
    const recipients = Array.from(safeCircleContacts.values()).filter(
      (c) => c.userId === user.id && c.notifyOnSos,
    );
    if (recipients.length === 0) {
      res.status(400).json({ error: 'Add at least one Safe Circle contact with alerts enabled.' });
      return;
    }
    pushNotification(
      user.id,
      'Safe Circle',
      'Safe Circle Alert Sent (Demo)',
      `Alert "${message}" dispatched in demo mode to ${recipients.map((r) => r.name).join(', ')}.`,
      true,
    );
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'SAFE_CIRCLE_ALERT_SENT',
      'SafeCircle',
      user.id,
      `Sent demo alert to ${recipients.length} trusted contacts.`,
    );
    res.json({ ok: true, recipientCount: recipients.length, recipients: recipients.map((r) => r.name) });
  });

  // --- Organizations & Responders ---
  app.get('/api/organizations', requireAuth, (_req, res) => {
    res.json({ organizations: Array.from(organizations.values()) });
  });

  app.post('/api/organizations', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const name = sanitizeText(req.body?.name, 100);
    const type = sanitizeText(req.body?.type, 40) as OrganizationType;
    const city = sanitizeText(req.body?.city, 60) || user.city || 'Lahore';
    const address = sanitizeText(req.body?.address, 140);
    const contactNumber = sanitizeText(req.body?.contactNumber, 40);

    if (name.length < 3 || address.length < 4 || contactNumber.length < 2) {
      res.status(400).json({ error: 'Organization name, address, and contact number are required.' });
      return;
    }

    const center = CITY_CENTERS[city] || CITY_CENTERS.Lahore;
    const id = generateId('ORG');
    const org: OrganizationRecord = {
      id,
      name,
      type: type || 'Help Foundation',
      city,
      address,
      contactNumber,
      verificationStatus: user.role === 'system_admin' ? 'Verified Partner (Demo)' : 'Pending Verification',
      lat: center.lat + (Math.random() - 0.5) * 0.025,
      lng: center.lng + (Math.random() - 0.5) * 0.025,
      isDemo: true,
      createdAt: nowIso(),
    };
    organizations.set(id, org);
    recordAudit(
      { id: user.id, email: user.email, role: user.role },
      'ORGANIZATION_REGISTERED',
      'Organization',
      id,
      `Registered organization "${name}" (${org.type}).`,
    );
    res.status(201).json({ organization: org });
  });

  app.patch(
    '/api/organizations/:id/verify',
    requireAuth,
    requireRole(['system_admin', 'org_admin']),
    (req: AuthenticatedRequest, res) => {
      const org = organizations.get(req.params.id);
      if (!org) {
        res.status(404).json({ error: 'Organization not found.' });
        return;
      }
      const next = sanitizeText(req.body?.verificationStatus, 40);
      if (next === 'Verified Partner (Demo)' || next === 'Pending Verification' || next === 'Suspended') {
        org.verificationStatus = next;
      }
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'ORGANIZATION_VERIFICATION_UPDATED',
        'Organization',
        org.id,
        `Set verification status to ${org.verificationStatus}.`,
      );
      res.json({ organization: org });
    },
  );

  app.get('/api/responders', requireAuth, (_req, res) => {
    res.json({ responders: Array.from(responders.values()) });
  });

  app.post(
    '/api/responders',
    requireAuth,
    requireRole(['org_admin', 'system_admin']),
    (req: AuthenticatedRequest, res) => {
      const name = sanitizeText(req.body?.name, 80);
      const organizationId = sanitizeText(req.body?.organizationId, 40);
      const roleTitle = sanitizeText(req.body?.roleTitle, 60) || 'Field Responder';
      const badgeCode = sanitizeText(req.body?.badgeCode, 20) || generateId('BDG');
      const org = organizations.get(organizationId);
      if (!name || !org) {
        res.status(400).json({ error: 'Valid responder name and organization are required.' });
        return;
      }
      const id = generateId('RSP');
      const responder: ResponderRecord = {
        id,
        name,
        organizationId: org.id,
        organizationName: org.name,
        organizationType: org.type,
        roleTitle,
        badgeCode,
        status: 'Available',
        city: org.city,
        lat: org.lat + (Math.random() - 0.5) * 0.01,
        lng: org.lng + (Math.random() - 0.5) * 0.01,
        isDemo: true,
      };
      responders.set(id, responder);
      res.status(201).json({ responder });
    },
  );

  app.patch(
    '/api/responders/:id/status',
    requireAuth,
    requireRole(['responder', 'org_admin', 'system_admin']),
    (req: AuthenticatedRequest, res) => {
      const resp = responders.get(req.params.id);
      if (!resp) {
        res.status(404).json({ error: 'Responder not found.' });
        return;
      }
      const status = sanitizeText(req.body?.status, 20) as ResponderStatus;
      if (!['Available', 'En Route', 'On Scene', 'Busy'].includes(status)) {
        res.status(400).json({ error: 'Invalid responder status.' });
        return;
      }
      resp.status = status;
      if (status === 'Available') resp.activeIncidentId = undefined;
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'RESPONDER_STATUS_CHANGED',
        'Responder',
        resp.id,
        `${resp.name} status updated to ${status}.`,
      );
      res.json({ responder: resp });
    },
  );

  // --- Notifications ---
  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const list = notifications.filter(
      (n) => n.userId === user.id || (user.role === 'system_admin' && n.type === 'System'),
    );
    res.json({ notifications: list });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const target = notifications.find((n) => n.id === req.params.id && n.userId === req.user!.id);
    if (!target) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    target.read = true;
    res.json({ notification: target });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    for (const n of notifications) {
      if (n.userId === req.user!.id) n.read = true;
    }
    res.json({ ok: true });
  });

  // --- AI Safety Assistant ---
  app.post('/api/assistant/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const message = sanitizeText(req.body?.message, 1200);
    if (!message) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    if (geminiClient) {
      try {
        const interaction = await geminiClient.interactions.create({
          model: 'gemini-helium',
          input: message,
          system_instruction:
            'You are the SAFEORA AI Safety Assistant for a public safety and emergency protection network prototype. Provide clear, calm, practical general safety precautions, guidance on using SAFEORA features (Emergency SOS, Safe Circle, Authorized CCTV, AI Monitoring, Incident Statuses, SAFEORA FREE PKR 0 forever plan, and PKR 1,000 one-time lifetime SAFEORA PROTECT demo membership), and always remind users to contact local official emergency services (e.g., Police 15, Rescue 1122, Ambulance 115, Fire 16 in Pakistan, or 911/112 internationally) in a real emergency. Never provide medical diagnoses, never claim emergency services were automatically dispatched, and never infer guilt or criminal identity. Keep answers concise and structured.',
          store: false,
        });
        const reply = interaction.output_text?.trim() || 'I could not generate a response right now. Please try again.';
        res.json({
          reply,
          mode: 'LIVE_GEMINI',
          timestamp: nowIso(),
        });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI service error';
        res.status(502).json({
          error: `Live AI assistant request failed: ${msg}`,
        });
        return;
      }
    }

    // Clearly labelled Demo Assistant when no external Gemini API key is configured
    const reply = generateDemoAssistantReply(message, user.city || 'Lahore');
    res.json({
      reply,
      mode: 'DEMO_ASSISTANT',
      timestamp: nowIso(),
    });
  });

  // --- Admin Command Center (System Admin Only) ---
  app.get(
    '/api/admin/overview',
    requireAuth,
    requireRole(['system_admin']),
    (_req, res) => {
      const allUsers = Array.from(users.values()).map(toUserProfile);
      const freeMemberships = allUsers.filter((u) => u.membership.status === 'ACTIVE_FREE').length;
      const premiumMemberships = allUsers.filter((u) => u.membership.status === 'ACTIVE_PREMIUM_DEMO').length;
      const activeMemberships = freeMemberships + premiumMemberships;
      const allCameras = Array.from(cameras.values()).map(toPublicCamera);
      const allIncidents = Array.from(incidents.values());
      const activeIncidents = allIncidents.filter(
        (i) => !['Resolved', 'Rejected / False Alarm'].includes(i.status),
      ).length;
      const verifiedIncidents = allIncidents.filter(
        (i) => i.verificationStatus === 'Verified by Operator',
      ).length;
      const availableResponders = Array.from(responders.values()).filter(
        (r) => r.status === 'Available',
      ).length;

      res.json({
        stats: {
          totalUsers: allUsers.length,
          activeMemberships,
          freeMemberships,
          premiumMemberships,
          registeredCameras: allCameras.filter((c) => c.status !== 'revoked').length,
          activeIncidents,
          verifiedIncidents,
          availableResponders,
          totalOrganizations: organizations.size,
        },
        users: allUsers,
        cameras: allCameras,
        organizations: Array.from(organizations.values()),
        responders: Array.from(responders.values()),
        incidents: allIncidents,
        auditLogs: auditLogs.slice(0, 80),
      });
    },
  );

  app.patch(
    '/api/admin/users/:id/role',
    requireAuth,
    requireRole(['system_admin']),
    (req: AuthenticatedRequest, res) => {
      const target = users.get(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const nextRole = sanitizeText(req.body?.role, 30) as UserRole;
      if (!['user', 'responder', 'org_admin', 'system_admin'].includes(nextRole)) {
        res.status(400).json({ error: 'Invalid role.' });
        return;
      }
      target.role = nextRole;
      savePersistedAccounts();
      recordAudit(
        { id: req.user!.id, email: req.user!.email, role: req.user!.role },
        'USER_ROLE_UPDATED',
        'User',
        target.id,
        `Updated ${target.email} role to ${nextRole}.`,
      );
      res.json({ user: toUserProfile(target) });
    },
  );

  // --- Serve Vite Middleware (Dev) or Built Assets (Prod) ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAFEORA AI Protection Network running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAFEORA server:', err);
  process.exit(1);
});

/**
 * Canonical backend-facing contracts for the next implementation phase.
 * Keep these provider-neutral and keep browser-only view models elsewhere.
 */

export type UserRole = 'traveler' | 'guide' | 'moderator' | 'admin';
export type SafetyStatus = 'safe' | 'unsafe';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
}

export interface PlaceRecord {
  id: string;
  name: string;
  area: string;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  entryFeeInr: number;
  verified: boolean;
  image?: string;
}

export interface SafetySnapshot {
  status: SafetyStatus;
  message: string;
  area?: string;
  activeAlertCount: number;
  updatedAt: string;
}

export interface SafetyReport {
  id: string;
  reporterId?: string;
  title: string;
  description: string;
  category?: string;
  severity: 'critical' | 'warning' | 'info';
  latitude?: number;
  longitude?: number;
  status: 'pending' | 'verified' | 'dismissed';
  createdAt?: string;
  reportedAt?: string;
}

export interface DashboardSummary {
  activeUsers: number;
  places: number;
  pendingReports: number;
  activeSafetyAlerts: number;
  pointsIssuedToday: number;
  updatedAt: string;
}

export interface FallbackMetadata {
  fallback: boolean;
  fallbackReason?: 'unavailable' | 'error';
}

export interface ApiError {
  code: string;
  message: string;
  requestId: string;
  timestamp: string;
}
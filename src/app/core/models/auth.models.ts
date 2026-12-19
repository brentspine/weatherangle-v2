import { PollenType } from './air-quality.models';

export interface RegisterEmailRequest {
  email: string;
}

export interface RegisterVerifyRequest {
  email: string;
  code: string;
}

export interface OtcTokenResponse {
  token: string;
}

export interface RegisterRequest {
  verificationToken: string;
  username: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

// /auth/login und /auth/refresh
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface Place {
  lat: number;
  lon: number;
}

// Nur gesetzt, wenn der Nutzer der Synchronisierung seiner Pollenarten zugestimmt hat
export interface PollenSync {
  consentAt: string;
  types: PollenType[];
}

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  startLocation: Place | null;
  favourites: Place[];
  pollenSync: PollenSync | null;
}

export interface PasswordResetInitiateRequest {
  email: string;
}

export interface PasswordResetVerifyRequest {
  email: string;
  code: string;
}

export interface PasswordResetRequest {
  resetToken: string;
  newPassword: string;
}

export interface ValidationErrorResponse {
  violations: Record<string, string>;
}

export interface SecurityVerifyRequest {
  code: string;
}

export interface SecurityChangePasswordRequest {
  securityToken: string;
  newPassword: string;
}

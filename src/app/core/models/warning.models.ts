// Spiegelt WarningResponse aus dem Backend (GET /weather/warnings)

export type WarningStatus = 'FRESH' | 'STALE' | 'UNAVAILABLE' | 'NOT_COVERED';
export type WarningSeverity = 'EXTREME' | 'SEVERE' | 'MODERATE' | 'MINOR' | 'UNKNOWN';
export type WarningUrgency = 'IMMEDIATE' | 'EXPECTED' | 'FUTURE' | 'PAST' | 'UNKNOWN';
export type WarningCertainty =
  | 'OBSERVED'
  | 'VERY_LIKELY'
  | 'LIKELY'
  | 'POSSIBLE'
  | 'UNLIKELY'
  | 'UNKNOWN';

export interface WarningRegion {
  name: string;
  countryCode: string;
  lat: number;
  lon: number;
}

export interface WeatherWarning {
  id: string;
  title: string | null;
  eventType: string | null;
  severity: WarningSeverity;
  urgency: WarningUrgency;
  certainty: WarningCertainty;
  areaName: string | null;
  description: string | null;
  instructions: string[];
  start: string | null;
  end: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
}

export interface WarningResponse {
  status: WarningStatus;
  region: WarningRegion | null;
  provider: string | null;
  fetchedAt: string | null;
  attribution: string | null;
  warnings: WeatherWarning[];
}

import { WeatherWarning } from '../../../core/models/warning.models';
import { DailyWeather, Forecast, HourlyWeather } from '../../../core/models/weather.models';
import { TranslationKey } from '../../../core/services/i18n.service';

export type DayFrame = 'today' | 'tomorrow' | 'later';

export type InsightKind = 'headline' | 'fact' | 'filler' | 'funfact';

/**
 * Parameter bleiben sprachneutral, übersetzt und formatiert wird erst in der Komponente.
 * - key: wird selbst übersetzt (z.B. Begrüßung, Wettercode)
 * - weekday/date: ISO Datum "YYYY-MM-DD", wird passend zur Sprache formatiert
 * - minutes: Dauer, wird zu "2 h 13 min"
 */
export type InsightParam =
  | string
  | number
  | { key: TranslationKey }
  | { weekday: string }
  | { date: string }
  | { minutes: number };

export interface Insight {
  id: string;
  key: TranslationKey;
  params?: Record<string, InsightParam>;
  icon: string;
  score: number;
  kind: InsightKind;
  mandatory?: boolean;
  caution?: boolean;
  /** Nur Überschrift: Wettercode für das kleine Symbol daneben */
  weatherCode?: number;
}

export interface InsightInput {
  /** Rohdaten inklusive Vortag (pastDays = 1) */
  forecast: Forecast;
  /** Gewählter Tag als "YYYY-MM-DD" (Ortszeit) */
  dayIso: string;
  /** Aktuelle Zeit in Millisekunden (UTC) */
  nowMs: number;
  /** UTC Offset des Browsers in Minuten (Osten positiv) */
  browserOffsetMinutes: number;
  /** null, wenn Warnungen nicht verfügbar sind */
  warnings: WeatherWarning[] | null;
}

export interface InsightContext {
  frame: DayFrame;
  dayIso: string;
  todayIso: string;
  tomorrowIso: string;
  /** Ortszeit jetzt als "YYYY-MM-DDTHH:mm" */
  nowIso: string;
  /** Ortszeit jetzt in Stunden, z.B. 14.5 */
  localHour: number;
  day: DailyWeather;
  previousDay?: DailyWeather;
  nextDay?: DailyWeather;
  /** Alle Tage ab heute (ohne Vortag) */
  upcomingDays: DailyWeather[];
  /** Alle Stunden der Rohdaten */
  allHours: HourlyWeather[];
  /** Stunden des gewählten Tages */
  dayHours: HourlyWeather[];
  /** Für heute nur die Stunden ab der aktuellen Stunde, sonst wie dayHours */
  relevantHours: HourlyWeather[];
  current?: Forecast['current'];
  locationOffsetMinutes: number;
  browserOffsetMinutes: number;
  /** Warnungen, die den gewählten Tag betreffen, null wenn unbekannt */
  dayWarnings: WeatherWarning[] | null;
  seed: string;
}

export type InsightRule = (ctx: InsightContext) => Insight | null;

import { AirQualityHour, PollenType } from '../../../core/models/air-quality.models';
import { WeatherWarning } from '../../../core/models/warning.models';
import { DailyWeather, Forecast, HourlyWeather } from '../../../core/models/weather.models';
import { TranslationKey } from '../../../core/services/i18n.service';
import { MeasureUnit } from '../units.util';

export type DayFrame = 'today' | 'tomorrow' | 'later';

export type InsightKind = 'headline' | 'fact' | 'filler' | 'funfact';

/**
 * Parameter bleiben sprachneutral, übersetzt und formatiert wird erst in der Komponente.
 * - key: wird selbst übersetzt (z.B. Begrüßung, Wettercode)
 * - weekday/date: ISO Datum "YYYY-MM-DD", wird passend zur Sprache formatiert
 * - minutes: Dauer, wird zu "2 h 13 min"
 * - measure: metrischer Messwert, wird je nach Einheitensystem umgerechnet und mit Einheit ausgegeben
 */
export type InsightParam =
  | string
  | number
  | { key: TranslationKey }
  | { weekday: string }
  | { date: string }
  | { minutes: number }
  | { measure: number; unit: MeasureUnit };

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
  /** Stündliche Luftqualität (Ortszeit), null solange sie lädt oder fehlt */
  airQuality?: readonly AirQualityHour[] | null;
  /** Pollenarten des Nutzers mit Warnung, je Tag (nur Typen, Details stehen in der Warnungskarte) */
  pollenAlertDays?: readonly { type: PollenType; days: readonly string[] }[];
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
  /** Luftqualität des Tages, heute erst ab der aktuellen Stunde. null ohne Daten */
  airQualityHours: AirQualityHour[] | null;
  /** Pollenarten des Nutzers mit Warnung an diesem Tag */
  pollenAlertTypes: PollenType[];
  seed: string;
}

export type InsightRule = (ctx: InsightContext) => Insight | null;

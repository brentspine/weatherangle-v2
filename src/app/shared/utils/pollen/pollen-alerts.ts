import { AirQualityHour, PollenType } from '../../../core/models/air-quality.models';
import { dateOf, localIso } from '../insights/insight-time';
import { MIN_HOURS_PER_DAY, POLLEN_FIELD, POLLEN_THRESHOLDS } from './pollen.config';

export type PollenLevel = 'MINOR' | 'MODERATE' | 'SEVERE';

const LEVEL_RANK: Record<PollenLevel, number> = { MINOR: 1, MODERATE: 2, SEVERE: 3 };

export interface PollenDayLevel {
  dayIso: string;
  level: PollenLevel;
  /** Tagesmittel in Pollen pro m³ */
  mean: number;
}

export interface PollenAlert {
  type: PollenType;
  severity: PollenLevel;
  firstDay: string;
  lastDay: string;
  /** Nur Tage ab "mässig", chronologisch */
  days: PollenDayLevel[];
}

export interface PollenAlertResult {
  alerts: PollenAlert[];
  /** Für keine der gewählten Arten gibt es Werte (außerhalb Europas oder der Saison) */
  noData: boolean;
  /** Heute in Ortszeit, für "heute" / "morgen" in der Anzeige */
  todayIso: string;
}

export interface PollenAlertInput {
  hours: readonly AirQualityHour[];
  types: readonly PollenType[];
  /** UTC Offset des Ortes, die Stundenzeiten sind Ortszeit */
  offsetMinutes: number;
  nowMs: number;
}

export function levelFor(type: PollenType, dailyMean: number): PollenLevel | null {
  const t = POLLEN_THRESHOLDS[type];
  if (t.severe !== null && dailyMean >= t.severe) return 'SEVERE';
  if (dailyMean >= t.moderate) return 'MODERATE';
  if (dailyMean >= t.minor) return 'MINOR';
  return null;
}

/** Eine Warnung pro Pollenart mit dem schlimmsten Tag ab heute (Ortszeit) */
export function buildPollenAlerts(input: PollenAlertInput): PollenAlertResult {
  const { hours, types, offsetMinutes, nowMs } = input;
  const todayIso = localIso(nowMs, offsetMinutes).slice(0, 10);
  if (types.length === 0) {
    return { alerts: [], noData: false, todayIso };
  }

  let anyValue = false;
  const alerts: PollenAlert[] = [];

  for (const type of types) {
    const field = POLLEN_FIELD[type];
    const byDay = new Map<string, number[]>();
    for (const hour of hours) {
      const value = hour.pollen?.[field];
      if (value === null || value === undefined) continue;
      anyValue = true;
      const day = dateOf(hour.time);
      if (day < todayIso) continue;
      const list = byDay.get(day) ?? [];
      list.push(value);
      byDay.set(day, list);
    }

    const days: PollenDayLevel[] = [];
    for (const [dayIso, values] of [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (values.length < MIN_HOURS_PER_DAY) continue;
      const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
      const level = levelFor(type, mean);
      if (level) days.push({ dayIso, level, mean });
    }

    if (days.length > 0) {
      const severity = days.reduce<PollenLevel>(
        (worst, d) => (LEVEL_RANK[d.level] > LEVEL_RANK[worst] ? d.level : worst),
        'MINOR',
      );
      alerts.push({
        type,
        severity,
        firstDay: days[0].dayIso,
        lastDay: days[days.length - 1].dayIso,
        days,
      });
    }
  }

  alerts.sort(
    (a, b) =>
      LEVEL_RANK[b.severity] - LEVEL_RANK[a.severity] || a.firstDay.localeCompare(b.firstDay),
  );
  return { alerts, noData: !anyValue, todayIso };
}

/** Pollenarten mit Warnung für heute, für den Hinweis in der Infokarte */
export function pollenTypesForDay(alerts: readonly PollenAlert[], dayIso: string): PollenType[] {
  return alerts.filter((a) => a.days.some((d) => d.dayIso === dayIso)).map((a) => a.type);
}

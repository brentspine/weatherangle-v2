import { AirQualityHour } from '../../../core/models/air-quality.models';
import { WeatherWarning } from '../../../core/models/warning.models';
import { DayFrame, InsightContext, InsightInput } from './insight.models';
import { addDays, dateOf, dayStartUtcMs, hourOf, isoOf, localIso } from './insight-time';

/** Baut alles zusammen, was die Regeln brauchen. null, wenn der gewählte Tag nicht in den Daten ist */
export function buildInsightContext(input: InsightInput): InsightContext | null {
  const { forecast, dayIso, nowMs, browserOffsetMinutes } = input;
  const daily = forecast.daily ?? [];
  const allHours = forecast.hourly ?? [];
  const locationOffsetMinutes = Math.round(forecast.timezone.utcOffsetSeconds / 60);

  const nowIso = localIso(nowMs, locationOffsetMinutes);
  const todayIso = nowIso.slice(0, 10);
  const tomorrowIso = addDays(todayIso, 1);

  const dayIndex = daily.findIndex((d) => dateOf(d.time) === dayIso);
  if (dayIndex === -1) {
    return null;
  }

  const dayHours = allHours.filter((h) => dateOf(h.time) === dayIso);
  const currentHourPrefix = nowIso.slice(0, 13);
  const frame: DayFrame =
    dayIso === todayIso ? 'today' : dayIso === tomorrowIso ? 'tomorrow' : 'later';
  const relevantHours =
    frame === 'today'
      ? dayHours.filter((h) => isoOf(h.time).slice(0, 13) >= currentHourPrefix)
      : dayHours;

  return {
    frame,
    dayIso,
    todayIso,
    tomorrowIso,
    nowIso,
    localHour: hourOf(nowIso),
    day: daily[dayIndex],
    previousDay: daily[dayIndex - 1],
    nextDay: daily[dayIndex + 1],
    upcomingDays: daily.filter((d) => dateOf(d.time) >= todayIso),
    allHours,
    dayHours,
    relevantHours,
    current: forecast.current,
    locationOffsetMinutes,
    browserOffsetMinutes,
    dayWarnings: warningsForDay(input.warnings, dayIso, locationOffsetMinutes, nowMs),
    airQualityHours: airQualityForDay(
      input.airQuality,
      dayIso,
      frame === 'today' ? currentHourPrefix : null,
    ),
    pollenAlertTypes: (input.pollenAlertDays ?? [])
      .filter((entry) => entry.days.includes(dayIso))
      .map((entry) => entry.type),
    seed: `${dayIso}|${forecast.lat.toFixed(2)}|${forecast.lon.toFixed(2)}`,
  };
}

function airQualityForDay(
  hours: readonly AirQualityHour[] | null | undefined,
  dayIso: string,
  fromHourPrefix: string | null,
): AirQualityHour[] | null {
  if (!hours) {
    return null;
  }
  return hours.filter(
    (h) =>
      dateOf(h.time) === dayIso &&
      (fromHourPrefix === null || isoOf(h.time).slice(0, 13) >= fromHourPrefix),
  );
}

// Warnungen haben echte Zeitstempel mit Offset, der Tag ist ein Ortstag
function warningsForDay(
  warnings: WeatherWarning[] | null,
  dayIso: string,
  offsetMinutes: number,
  nowMs: number,
): WeatherWarning[] | null {
  if (!warnings) {
    return null;
  }
  const dayStart = dayStartUtcMs(dayIso, offsetMinutes);
  const dayEnd = dayStart + 24 * 60 * 60_000;
  return warnings.filter((warning) => {
    const start = warning.start ? Date.parse(warning.start) : -Infinity;
    const end = warning.end ? Date.parse(warning.end) : Infinity;
    return start < dayEnd && end > dayStart && end > nowMs;
  });
}

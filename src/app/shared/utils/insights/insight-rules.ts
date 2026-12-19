import { HourlyWeather } from '../../../core/models/weather.models';
import { TranslationKey } from '../../../core/services/i18n.service';
import { weatherCodeKey } from '../weather-code.util';
import { INSIGHT_CONFIG, TemperatureBand } from './insight.config';
import { Insight, InsightContext, InsightParam, InsightRule } from './insight.models';
import { MeasureUnit } from '../units.util';
import { POLLEN_NAME_KEY } from '../pollen/pollen-names';
import { addDays, dateOf, hourEndLabel, hourOf, isoOf, minutesOf } from './insight-time';
import { hourLabel } from '../hourly.util';
import { seededPick } from './seeded-random';

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const FOG_CODES = new Set([45, 48]);
const FREEZING_CODES = new Set([56, 57, 66, 67]);

const { scores } = INSIGHT_CONFIG;

/** Rundet und vermeidet "-0" */
export function roundTemp(value: number): number {
  return Math.round(value) || 0;
}

/** Metrischer Messwert, die Komponente rechnet ins gewählte Einheitensystem um */
export function measure(value: number, unit: MeasureUnit): InsightParam {
  return { measure: value, unit };
}

export function temperatureBand(max: number): TemperatureBand {
  return INSIGHT_CONFIG.temperatureBands.find((entry) => max <= entry.max)!.band;
}

function bandKey(band: TemperatureBand, attributive: boolean): TranslationKey {
  return `insight.band.${band}${attributive ? '.day' : ''}` as TranslationKey;
}

export function greetingKey(localHour: number): TranslationKey {
  const { morningFrom, afternoonFrom, eveningFrom, nightFrom } = INSIGHT_CONFIG.greeting;
  if (localHour >= morningFrom && localHour < afternoonFrom) return 'insight.greeting.morning';
  if (localHour >= afternoonFrom && localHour < eveningFrom) return 'insight.greeting.afternoon';
  if (localHour >= eveningFrom && localHour < nightFrom) return 'insight.greeting.evening';
  return 'insight.greeting.night';
}

/** Spätabends oder nachts, dann geht der Blick eher auf die Nacht und morgen */
export function isLate(ctx: InsightContext): boolean {
  return (
    ctx.localHour >= INSIGHT_CONFIG.lateFrom || ctx.localHour < INSIGHT_CONFIG.greeting.morningFrom
  );
}

function hourIndex(ctx: InsightContext, hour: HourlyWeather): number {
  return ctx.allHours.indexOf(hour);
}

/** Stunden ab jetzt bis zur angegebenen Stunde am nächsten Morgen */
function nightHours(ctx: InsightContext): HourlyWeather[] {
  const morningIso =
    ctx.localHour < INSIGHT_CONFIG.greeting.morningFrom ? ctx.todayIso : ctx.tomorrowIso;
  const until = `${morningIso}T${String(INSIGHT_CONFIG.frost.nightUntilHour).padStart(2, '0')}`;
  const from = ctx.nowIso.slice(0, 13);
  return ctx.allHours.filter((h) => {
    const prefix = isoOf(h.time).slice(0, 13);
    return prefix >= from && prefix <= until;
  });
}

function upcomingHours(ctx: InsightContext): HourlyWeather[] {
  const from = ctx.nowIso.slice(0, 13);
  return ctx.allHours
    .filter((h) => isoOf(h.time).slice(0, 13) >= from)
    .slice(0, INSIGHT_CONFIG.rain.lookaheadHours);
}

function isCurrentHour(ctx: InsightContext, hour: HourlyWeather | undefined): boolean {
  return !!hour && isoOf(hour.time).slice(0, 13) === ctx.nowIso.slice(0, 13);
}

function maxBy<T>(items: T[], value: (item: T) => number | undefined): T | undefined {
  let best: T | undefined;
  let bestValue = -Infinity;
  for (const item of items) {
    const v = value(item);
    if (v !== undefined && v > bestValue) {
      best = item;
      bestValue = v;
    }
  }
  return best;
}

/** Zusammenhängender Abschnitt ab Index start, für den predicate gilt */
function stretchFrom<T>(items: T[], start: number, predicate: (item: T) => boolean): T[] {
  const result: T[] = [];
  for (let i = start; i < items.length && predicate(items[i]); i++) {
    result.push(items[i]);
  }
  return result;
}

function maxProbability(hours: HourlyWeather[]): number | undefined {
  const values = hours
    .map((h) => h.precipitationProbability)
    .filter((v): v is number => v !== undefined);
  return values.length > 0 ? Math.round(Math.max(...values)) : undefined;
}

// Überschrift

export function headlineRule(ctx: InsightContext): Insight | null {
  const { day, frame } = ctx;
  const max = day.temperatureMax;
  const min = day.temperatureMin;
  if (max === undefined || min === undefined) {
    return null;
  }
  const band = temperatureBand(max);
  const variant = seededPick([1, 2], `${ctx.seed}|headline`);
  const base = { id: 'headline', icon: '', score: 1000, kind: 'headline' as const };
  const weatherCode = day.weatherCode;

  if (frame === 'today') {
    const greeting = { key: greetingKey(ctx.localHour) };
    if (isLate(ctx)) {
      const temps = nightHours(ctx)
        .map((h) => h.temperature)
        .filter((t): t is number => t !== undefined);
      const nightMin = temps.length > 0 ? Math.min(...temps) : min;
      return {
        ...base,
        key: 'insight.headline.tonight',
        params: { greeting, min: measure(nightMin, 'temp') },
        weatherCode: ctx.current?.weatherCode ?? weatherCode,
      };
    }
    return {
      ...base,
      key: variant === 1 ? 'insight.headline.today.1' : 'insight.headline.today.2',
      params: {
        greeting,
        adj: { key: bandKey(band, variant === 2) },
        max: measure(max, 'temp'),
      },
      weatherCode,
    };
  }

  if (frame === 'tomorrow') {
    return {
      ...base,
      key: variant === 1 ? 'insight.headline.tomorrow.1' : 'insight.headline.tomorrow.2',
      params: {
        adj: { key: bandKey(band, variant === 2) },
        min: measure(min, 'temp'),
        max: measure(max, 'temp'),
      },
      weatherCode,
    };
  }

  return {
    ...base,
    key: 'insight.headline.later',
    params: {
      weekday: { weekday: ctx.dayIso },
      date: { date: ctx.dayIso },
      adj: { key: bandKey(band, false) },
      min: measure(min, 'temp'),
      max: measure(max, 'temp'),
    },
    weatherCode,
  };
}

// Fakten

export const warningsRule: InsightRule = (ctx): Insight | null => {
  const count = ctx.dayWarnings?.length ?? 0;
  if (count === 0) {
    return null;
  }
  return {
    id: 'warnings',
    key: count === 1 ? 'insight.warnings.one' : 'insight.warnings.many',
    params: { count },
    icon: 'warning',
    score: scores.warnings,
    kind: 'fact',
    mandatory: true,
    caution: true,
  };
};

export const snowRule: InsightRule = (ctx): Insight | null => {
  const isSnowy = (h: HourlyWeather) => (h.snowfall ?? 0) > 0 || SNOW_CODES.has(h.weatherCode);
  const snowy = ctx.relevantHours.filter(isSnowy);
  const base = {
    id: 'snow',
    icon: 'ac_unit',
    score: scores.snow,
    kind: 'fact' as const,
    mandatory: true,
    caution: true,
  };

  if (snowy.length === 0) {
    const sum = ctx.day.snowfallSum ?? 0;
    // Ohne passende Stunden, aber mit Tagessumme (nur für andere Tage sinnvoll)
    if (ctx.frame !== 'today' && sum > 0) {
      return { ...base, key: 'insight.snow.day', params: { cm: measure(snowAmount(sum), 'cm') } };
    }
    return null;
  }

  const total = ctx.relevantHours.reduce((sum, h) => sum + (h.snowfall ?? 0), 0);
  const first = snowy[0];
  if (total < INSIGHT_CONFIG.snow.lightTotal) {
    return { ...base, key: 'insight.snow.flakes', params: { time: hourLabel(first.time) } };
  }
  if (ctx.frame === 'today' && isCurrentHour(ctx, first)) {
    return { ...base, key: 'insight.snow.now', params: { cm: measure(snowAmount(total), 'cm') } };
  }
  return {
    ...base,
    key: 'insight.snow.from',
    params: { time: hourLabel(first.time), cm: measure(snowAmount(total), 'cm') },
  };
};

function snowAmount(cm: number): number {
  return cm < 1 ? Math.round(cm * 10) / 10 : Math.round(cm);
}

function isBlackIceHour(ctx: InsightContext, hour: HourlyWeather): boolean {
  const { blackIceTemperature, blackIcePrecipitation, blackIceLookbackHours } =
    INSIGHT_CONFIG.frost;
  if (hour.temperature === undefined || hour.temperature > blackIceTemperature) {
    return false;
  }
  if (FREEZING_CODES.has(hour.weatherCode)) {
    return true;
  }
  const index = hourIndex(ctx, hour);
  const window = ctx.allHours.slice(Math.max(0, index - blackIceLookbackHours), index + 1);
  const liquid = window.reduce((sum, h) => sum + (h.rain ?? 0) + (h.showers ?? 0), 0);
  return liquid >= blackIcePrecipitation;
}

function isCommuteHour(hour: HourlyWeather): boolean {
  return (INSIGHT_CONFIG.frost.commuteHours as readonly number[]).includes(
    Math.floor(hourOf(hour.time)),
  );
}

function isFrostHour(hour: HourlyWeather): boolean {
  return hour.temperature !== undefined && hour.temperature <= INSIGHT_CONFIG.frost.maxTemperature;
}

export const frostRule: InsightRule = (ctx): Insight | null => {
  const base = { id: 'frost', icon: 'severe_cold', kind: 'fact' as const, caution: true };

  // Spät am Abend: die Nacht bis morgen früh zusammenfassen
  if (ctx.frame === 'today' && isLate(ctx)) {
    const hours = nightHours(ctx);
    const temps = hours.map((h) => h.temperature).filter((t): t is number => t !== undefined);
    if (temps.length === 0 || Math.min(...temps) > INSIGHT_CONFIG.frost.maxTemperature) {
      return null;
    }
    const roads = hours.some((h) => isBlackIceHour(ctx, h) || (isCommuteHour(h) && isFrostHour(h)));
    return {
      ...base,
      key: roads ? 'insight.frostNight.roads' : 'insight.frostNight',
      params: { min: measure(Math.min(...temps), 'temp') },
      score: roads ? scores.frost : scores.frostNight,
      mandatory: roads,
    };
  }

  const blackIce = ctx.relevantHours.find(
    (h) => hourOf(h.time) >= INSIGHT_CONFIG.fog.fromHour && isBlackIceHour(ctx, h),
  );
  if (blackIce) {
    return {
      ...base,
      key: 'insight.blackIce',
      params: { time: hourLabel(blackIce.time) },
      score: scores.frost,
      mandatory: true,
    };
  }

  const frostHours = ctx.relevantHours.filter((h) => isCommuteHour(h) && isFrostHour(h));
  if (frostHours.length === 0) {
    return null;
  }
  const first = frostHours[0];
  const coldest = Math.min(...frostHours.map((h) => h.temperature!));
  return {
    ...base,
    key: hourOf(first.time) < 12 ? 'insight.frost.morning' : 'insight.frost.evening',
    params: { temp: measure(coldest, 'temp') },
    score: scores.frost,
    mandatory: true,
  };
};

export const fogRule: InsightRule = (ctx): Insight | null => {
  const { fromHour, untilHour, maxVisibility } = INSIGHT_CONFIG.fog;
  const isFoggy = (h: HourlyWeather) =>
    FOG_CODES.has(h.weatherCode) || (h.visibility !== undefined && h.visibility < maxVisibility);
  const hours = ctx.relevantHours.filter((h) => {
    const hour = hourOf(h.time);
    return hour >= fromHour && hour <= untilHour;
  });
  const start = hours.findIndex(isFoggy);
  if (start === -1) {
    return null;
  }
  const stretch = stretchFrom(hours, start, isFoggy);
  const first = stretch[0];
  const until = hourEndLabel(stretch[stretch.length - 1].time);
  const base = {
    id: 'fog',
    icon: 'foggy',
    score: scores.fog,
    kind: 'fact' as const,
    mandatory: true,
    caution: true,
  };
  if (ctx.frame === 'today' && isCurrentHour(ctx, first)) {
    return { ...base, key: 'insight.fog.now', params: { until } };
  }
  return { ...base, key: 'insight.fog.window', params: { from: hourLabel(first.time), until } };
};

export function isWetHour(h: HourlyWeather): boolean {
  const { minPrecipitation, minProbability, minProbabilityWithPrecipitation } = INSIGHT_CONFIG.rain;
  if ((h.snowfall ?? 0) > 0 || SNOW_CODES.has(h.weatherCode)) {
    return false;
  }
  const liquid =
    h.rain !== undefined || h.showers !== undefined
      ? (h.rain ?? 0) + (h.showers ?? 0)
      : (h.precipitation ?? 0);
  const probability = h.precipitationProbability;
  // Das Modell meldet manchmal etwas Niederschlag bei 0 % Wahrscheinlichkeit, das ist kein Regen
  const plausible = probability === undefined || probability >= minProbabilityWithPrecipitation;
  return (liquid >= minPrecipitation && plausible) || (probability ?? 0) >= minProbability;
}

export const rainRule: InsightRule = (ctx): Insight | null => {
  const base = { id: 'rain', icon: 'rainy', score: scores.rain, kind: 'fact' as const };
  const dry = { ...base, icon: 'humidity_low', score: scores.dry };

  if (ctx.frame === 'today') {
    const upcoming = upcomingHours(ctx);
    if (upcoming.length === 0) {
      return null;
    }

    // Regnet es gerade?
    if (isWetHour(upcoming[0]) && isCurrentHour(ctx, upcoming[0])) {
      const dryIndex = upcoming.findIndex((h) => !isWetHour(h));
      if (dryIndex === -1 || dateOf(upcoming[dryIndex].time) !== ctx.todayIso) {
        return { ...base, key: 'insight.rain.restOfDay' };
      }
      return {
        ...base,
        key: 'insight.rain.until',
        params: { time: hourLabel(upcoming[dryIndex].time) },
      };
    }

    const todayIndex = ctx.relevantHours.findIndex(isWetHour);
    if (todayIndex !== -1) {
      const stretch = stretchFrom(ctx.relevantHours, todayIndex, isWetHour);
      const prob = maxProbability(stretch);
      const time = hourLabel(stretch[0].time);
      return prob === undefined
        ? { ...base, key: 'insight.rain.fromNoProb', params: { time } }
        : { ...base, key: 'insight.rain.from', params: { time, prob } };
    }

    const nextWet = upcoming.find(isWetHour);
    if (!nextWet) {
      return { ...dry, key: 'insight.rain.dryAhead' };
    }
    const wetDate = dateOf(nextWet.time);
    if (wetDate === ctx.tomorrowIso) {
      const hour = hourOf(nextWet.time);
      const key: TranslationKey =
        hour < 12
          ? 'insight.rain.dryUntilTomorrow.morning'
          : hour < 18
            ? 'insight.rain.dryUntilTomorrow.afternoon'
            : 'insight.rain.dryUntilTomorrow.evening';
      return { ...dry, key };
    }
    return { ...dry, key: 'insight.rain.dryUntilDay', params: { weekday: { weekday: wetDate } } };
  }

  const wet = ctx.dayHours.filter(isWetHour);
  if (wet.length === 0) {
    return ctx.dayHours.length > 0
      ? { ...dry, key: 'insight.rain.dryDay', score: scores.dry - 5 }
      : null;
  }
  const prob = maxProbability(wet) ?? 0;
  if (wet.length >= INSIGHT_CONFIG.rain.allDayHours) {
    return { ...base, key: 'insight.rain.allDay', params: { prob } };
  }
  // Verstreute nasse Stunden sind eher Schauer als durchgehender Regen
  const span = Math.round(hourOf(wet[wet.length - 1].time) - hourOf(wet[0].time)) + 1;
  const scattered = wet.length / span < INSIGHT_CONFIG.rain.minWetShare;
  return {
    ...base,
    key: scattered ? 'insight.rain.onAndOff' : 'insight.rain.window',
    params: {
      from: hourLabel(wet[0].time),
      until: hourEndLabel(wet[wet.length - 1].time),
      prob,
    },
  };
};

export const windRule: InsightRule = (ctx): Insight | null => {
  const { minGusts, stormGusts, maxScoreAt } = INSIGHT_CONFIG.wind;
  const hours = ctx.frame === 'today' ? ctx.relevantHours : ctx.dayHours;
  const peak = maxBy(hours, (h) => h.windGusts10m);
  const gusts =
    ctx.frame === 'today' ? peak?.windGusts10m : (ctx.day.windGustsMax ?? peak?.windGusts10m);
  if (gusts === undefined || gusts < minGusts) {
    return null;
  }
  const ratio = (Math.min(gusts, maxScoreAt) - minGusts) / (maxScoreAt - minGusts);
  const params: Record<string, InsightParam> = { gusts: measure(gusts, 'speed') };
  const storm = gusts >= stormGusts;
  // Uhrzeit nur nennen, wenn die Stundenwerte die Böen auch wirklich zeigen
  const withTime = peak?.windGusts10m !== undefined && peak.windGusts10m >= minGusts;
  if (withTime) {
    params['time'] = hourLabel(peak.time);
  }
  const key: TranslationKey = storm
    ? withTime
      ? 'insight.wind.storm'
      : 'insight.wind.stormNoTime'
    : withTime
      ? 'insight.wind.gusty'
      : 'insight.wind.gustyNoTime';
  return {
    id: 'wind',
    key,
    params,
    icon: 'air',
    score: scores.windBase + ratio * (scores.windMax - scores.windBase),
    kind: 'fact',
    caution: storm,
  };
};

export const uvRule: InsightRule = (ctx): Insight | null => {
  const { minIndex, veryHighIndex, peakPassedHour } = INSIGHT_CONFIG.uv;
  const uv = ctx.day.uvIndexMax;
  if (uv === undefined || uv < minIndex) {
    return null;
  }
  if (ctx.frame === 'today' && ctx.localHour >= peakPassedHour) {
    return null;
  }
  return {
    id: 'uv',
    key: uv >= veryHighIndex ? 'insight.uv.veryHigh' : 'insight.uv.high',
    params: { uv: Math.round(uv) },
    icon: 'wb_sunny',
    score: Math.min(scores.uvMax, scores.uvBase + (uv - minIndex) * 8),
    kind: 'fact',
  };
};

export const airQualityRule: InsightRule = (ctx): Insight | null => {
  const { poor, veryPoor } = INSIGHT_CONFIG.airQuality;
  let peak: { time: string; aqi: number } | null = null;
  for (const hour of ctx.airQualityHours ?? []) {
    if (hour.europeanAqi !== null && (!peak || hour.europeanAqi > peak.aqi)) {
      peak = { time: hour.time, aqi: hour.europeanAqi };
    }
  }
  if (!peak || peak.aqi < poor) {
    return null;
  }
  const veryBad = peak.aqi >= veryPoor;
  return {
    id: 'airQuality',
    key: veryBad ? 'insight.airQuality.veryPoor' : 'insight.airQuality.poor',
    params: { time: hourLabel(peak.time) },
    icon: 'masks',
    score: veryBad ? scores.airQualityVeryPoor : scores.airQualityPoor,
    kind: 'fact',
    caution: veryBad,
  };
};

// Nur ein Hinweis auf die Warnungskarte, die Details stehen dort
export const pollenRule: InsightRule = (ctx): Insight | null => {
  const types = ctx.pollenAlertTypes;
  if (types.length === 0) {
    return null;
  }
  const base = { id: 'pollen', icon: 'local_florist', score: scores.pollen, kind: 'fact' as const };
  return types.length === 1
    ? {
        ...base,
        key: 'insight.pollen.one',
        params: { type: { key: POLLEN_NAME_KEY[types[0]] } },
      }
    : { ...base, key: 'insight.pollen.many', params: { count: types.length } };
};

export const swingRule: InsightRule = (ctx): Insight | null => {
  const { temperatureMax: max, temperatureMin: min } = ctx.day;
  if (max === undefined || min === undefined || max - min < INSIGHT_CONFIG.swing.minDifference) {
    return null;
  }
  // Abends lohnt sich der Hinweis für den heutigen Tag nicht mehr
  if (ctx.frame === 'today' && ctx.localHour >= 12) {
    return null;
  }
  return {
    id: 'swing',
    key: 'insight.swing',
    icon: 'thermostat',
    score: scores.swing,
    kind: 'fact',
  };
};

export const yesterdayRule: InsightRule = (ctx): Insight | null => {
  const { fromHour, untilHour, minDifference } = INSIGHT_CONFIG.yesterday;
  if (ctx.frame !== 'today' || ctx.localHour < fromHour || ctx.localHour >= untilHour) {
    return null;
  }
  const nowTemp =
    ctx.current?.temperature ?? ctx.allHours.find((h) => isCurrentHour(ctx, h))?.temperature;
  const yesterdayPrefix = `${addDays(ctx.todayIso, -1)}${ctx.nowIso.slice(10, 13)}`;
  const then = ctx.allHours.find((h) => isoOf(h.time).startsWith(yesterdayPrefix))?.temperature;
  if (nowTemp === undefined || then === undefined) {
    return null;
  }
  const delta = Math.round(nowTemp - then);
  if (Math.abs(delta) < minDifference) {
    return null;
  }
  return {
    id: 'yesterday',
    key: delta > 0 ? 'insight.yesterday.warmer' : 'insight.yesterday.colder',
    params: { delta: measure(Math.abs(delta), 'tempDelta') },
    icon: 'history',
    score: scores.yesterday,
    kind: 'fact',
  };
};

export const tomorrowPreviewRule: InsightRule = (ctx): Insight | null => {
  const next = ctx.nextDay;
  if (ctx.frame !== 'today' || ctx.localHour < INSIGHT_CONFIG.lateFrom || !next) {
    return null;
  }
  if (next.temperatureMax === undefined || next.temperatureMin === undefined) {
    return null;
  }
  return {
    id: 'tomorrow',
    key: 'insight.tomorrowPreview',
    params: {
      condition: { key: weatherCodeKey(next.weatherCode) },
      min: measure(next.temperatureMin, 'temp'),
      max: measure(next.temperatureMax, 'temp'),
    },
    icon: 'event',
    score: scores.tomorrowPreview,
    kind: 'fact',
  };
};

export const localTimeRule: InsightRule = (ctx): Insight | null => {
  const difference = Math.abs(ctx.locationOffsetMinutes - ctx.browserOffsetMinutes);
  if (ctx.frame !== 'today' || difference < INSIGHT_CONFIG.localTime.minOffsetDifferenceMinutes) {
    return null;
  }
  return {
    id: 'localTime',
    key: 'insight.localTime',
    params: { time: ctx.nowIso.slice(11, 16) },
    icon: 'schedule',
    score: scores.localTime,
    kind: 'fact',
  };
};

export const FACT_RULES: InsightRule[] = [
  warningsRule,
  snowRule,
  frostRule,
  fogRule,
  rainRule,
  windRule,
  uvRule,
  airQualityRule,
  pollenRule,
  swingRule,
  yesterdayRule,
  tomorrowPreviewRule,
  localTimeRule,
];

// Lückenfüller, wenn sonst kaum etwas zu sagen ist

export function fillerRule(ctx: InsightContext): Insight | null {
  const { sunrise, sunset } = ctx.day;
  const base = { id: 'sun', icon: 'wb_twilight', score: scores.filler, kind: 'filler' as const };
  if (!sunrise || !sunset) {
    return null;
  }
  if (ctx.frame === 'today') {
    const now = minutesOf(ctx.nowIso);
    if (now < minutesOf(sunrise)) {
      return {
        ...base,
        key: 'insight.sunriseIn',
        params: { duration: { minutes: minutesOf(sunrise) - now } },
      };
    }
    if (now < minutesOf(sunset)) {
      return {
        ...base,
        key: 'insight.sunsetIn',
        params: { duration: { minutes: minutesOf(sunset) - now } },
      };
    }
    const nextSunrise = ctx.nextDay?.sunrise;
    return nextSunrise
      ? { ...base, key: 'insight.sunriseTomorrow', params: { time: hourLabel(nextSunrise) } }
      : null;
  }
  return {
    ...base,
    key: 'insight.sunTimes',
    params: { rise: hourLabel(sunrise), set: hourLabel(sunset) },
  };
}

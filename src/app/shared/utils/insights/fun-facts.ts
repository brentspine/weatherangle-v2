import { TranslationKey } from '../../../core/services/i18n.service';
import { INSIGHT_CONFIG } from './insight.config';
import { DayFrame, Insight, InsightContext, InsightParam } from './insight.models';
import { dateOf, dayStartUtcMs, hourOf, minuteOfDay } from './insight-time';
import { seededWeightedPick } from './seeded-random';
import { measure } from './insight-rules';

export interface FunFact {
  id: string;
  key: TranslationKey;
  params?: Record<string, InsightParam>;
  /** Seltene Ereignisse bekommen mehr Gewicht */
  weight: number;
}

type FunFactRule = (ctx: InsightContext) => FunFact | null;

const cfg = INSIGHT_CONFIG.funFacts;

const FRAME_SUFFIX: Record<DayFrame, string> = {
  today: 'today',
  tomorrow: 'tomorrow',
  later: 'later',
};

/** Verschiebung von Sonnenauf- oder untergang gegenüber dem Vortag */
function sunShift(ctx: InsightContext, field: 'sunrise' | 'sunset'): FunFact | null {
  const today = ctx.day[field];
  const before = ctx.previousDay?.[field];
  if (!today || !before) {
    return null;
  }
  const shift = minuteOfDay(today) - minuteOfDay(before);
  if (Math.abs(shift) < cfg.minShiftMinutes) {
    return null;
  }
  const direction = shift > 0 ? 'later' : 'earlier';
  return {
    id: field,
    key: `insight.fun.${field}.${direction}.${FRAME_SUFFIX[ctx.frame]}` as TranslationKey,
    params: { minutes: Math.abs(shift) },
    weight: 2,
  };
}

const sunriseShift: FunFactRule = (ctx) => sunShift(ctx, 'sunrise');
const sunsetShift: FunFactRule = (ctx) => sunShift(ctx, 'sunset');

const daylightChange: FunFactRule = (ctx) => {
  const today = ctx.day.daylightDuration;
  const before = ctx.previousDay?.daylightDuration;
  if (today === undefined || before === undefined) {
    return null;
  }
  const minutes = Math.round(Math.abs(today - before) / 60);
  if (minutes < cfg.minShiftMinutes) {
    return null;
  }
  return {
    id: 'daylight',
    key: today > before ? 'insight.fun.daylight.longer' : 'insight.fun.daylight.shorter',
    params: { minutes },
    weight: 1,
  };
};

// Wendepunkt der Tageslänge, also Winter- oder Sommeranfang
const solstice: FunFactRule = (ctx) => {
  const today = ctx.day.daylightDuration;
  const before = ctx.previousDay?.daylightDuration;
  const after = ctx.nextDay?.daylightDuration;
  if (today === undefined || before === undefined || after === undefined) {
    return null;
  }
  // Polartag und Polarnacht haben konstante Werte, dort gibt es keinen Wendepunkt
  if (today <= 0 || today >= 86_000) {
    return null;
  }
  if (today < before && today <= after) {
    return { id: 'solstice', key: 'insight.fun.shortestDay', weight: 20 };
  }
  if (today > before && today >= after) {
    return { id: 'solstice', key: 'insight.fun.longestDay', weight: 20 };
  }
  return null;
};

const polar: FunFactRule = (ctx) => {
  const daylight = ctx.day.daylightDuration;
  if (daylight === undefined) {
    return null;
  }
  if (daylight <= 0) {
    return { id: 'polar', key: 'insight.fun.polarNight', weight: 10 };
  }
  if (daylight >= 86_000) {
    return { id: 'polar', key: 'insight.fun.midnightSun', weight: 10 };
  }
  return null;
};

const sunshine: FunFactRule = (ctx) => {
  const seconds = ctx.day.sunshineDuration;
  const daylight = ctx.day.daylightDuration ?? 0;
  if (seconds === undefined || daylight <= 0) {
    return null;
  }
  const hours = Math.round(seconds / 3600);
  if (hours >= cfg.sunnyHours) {
    return { id: 'sunshine', key: 'insight.fun.sunny', params: { hours }, weight: 2 };
  }
  if (seconds === 0) {
    return { id: 'sunshine', key: 'insight.fun.noSun', weight: 1 };
  }
  return null;
};

// Wärmster oder kältester Tag der geladenen Vorhersage
const extremeDay: FunFactRule = (ctx) => {
  const days = ctx.upcomingDays;
  const max = ctx.day.temperatureMax;
  if (days.length < cfg.minRangeDays || max === undefined) {
    return null;
  }
  const others = days
    .filter((d) => dateOf(d.time) !== ctx.dayIso)
    .map((d) => d.temperatureMax)
    .filter((t): t is number => t !== undefined);
  if (others.length === 0) {
    return null;
  }
  if (max >= Math.max(...others) + cfg.rangeMargin) {
    return { id: 'extreme', key: 'insight.fun.warmest', params: { days: days.length }, weight: 3 };
  }
  if (max <= Math.min(...others) - cfg.rangeMargin) {
    return { id: 'extreme', key: 'insight.fun.coldest', params: { days: days.length }, weight: 3 };
  }
  return null;
};

const windChill: FunFactRule = (ctx) => {
  const feels = ctx.day.apparentTemperatureMin;
  const actual = ctx.day.temperatureMin;
  if (feels === undefined || actual === undefined || actual - feels < cfg.windChillDifference) {
    return null;
  }
  return {
    id: 'windChill',
    key: 'insight.fun.windChill',
    params: { feels: measure(feels, 'temp') },
    weight: 1,
  };
};

const snowCover: FunFactRule = (ctx) => {
  const depths = ctx.dayHours.map((h) => h.snowDepth).filter((d): d is number => d !== undefined);
  const depth = depths.length > 0 ? Math.max(...depths) : 0;
  if (depth < cfg.minSnowDepth) {
    return null;
  }
  return {
    id: 'snowCover',
    key: 'insight.fun.snowCover',
    params: { cm: measure(Math.round(depth * 100), 'cm') },
    weight: 2,
  };
};

const muggy: FunFactRule = (ctx) => {
  const dewPoints = ctx.dayHours.map((h) => h.dewPoint).filter((d): d is number => d !== undefined);
  if (dewPoints.length === 0 || Math.max(...dewPoints) < cfg.muggyDewPoint) {
    return null;
  }
  return { id: 'muggy', key: 'insight.fun.muggy', weight: 2 };
};

// Stärkster Druckabfall innerhalb eines Fensters, das am gewählten Tag beginnt
const pressureDrop: FunFactRule = (ctx) => {
  let biggest = 0;
  for (const hour of ctx.dayHours) {
    const index = ctx.allHours.indexOf(hour);
    const later = ctx.allHours[index + cfg.pressureWindowHours];
    if (hour.pressureMsl !== undefined && later?.pressureMsl !== undefined) {
      biggest = Math.max(biggest, hour.pressureMsl - later.pressureMsl);
    }
  }
  if (biggest < cfg.pressureDrop) {
    return null;
  }
  return {
    id: 'pressure',
    key: 'insight.fun.pressureDrop',
    params: { hpa: measure(biggest, 'pressure') },
    weight: 2,
  };
};

const clearNight: FunFactRule = (ctx) => {
  if (ctx.frame === 'later' || (ctx.frame === 'today' && ctx.localHour >= cfg.clearNightHour + 1)) {
    return null;
  }
  const hour = ctx.dayHours.find((h) => Math.floor(hourOf(h.time)) === cfg.clearNightHour);
  if (hour?.cloudCover === undefined || hour.cloudCover >= cfg.clearNightCloudCover) {
    return null;
  }
  return { id: 'clearNight', key: 'insight.fun.clearNight', weight: 2 };
};

// Mondphase aus einem bekannten Neumond und der mittleren synodischen Periode
const SYNODIC_MONTH_DAYS = 29.530588853;
const REFERENCE_NEW_MOON_MS = Date.parse('2000-01-06T18:14:00Z');
const DAY_MS = 86_400_000;

export function moonAgeDays(utcMs: number): number {
  const age = ((utcMs - REFERENCE_NEW_MOON_MS) / DAY_MS) % SYNODIC_MONTH_DAYS;
  return age < 0 ? age + SYNODIC_MONTH_DAYS : age;
}

const moon: FunFactRule = (ctx) => {
  const start = moonAgeDays(dayStartUtcMs(ctx.dayIso, ctx.locationOffsetMinutes));
  const end = start + 1;
  const full = SYNODIC_MONTH_DAYS / 2;
  if (start <= full && end > full) {
    return { id: 'moon', key: 'insight.fun.fullMoon', weight: 5 };
  }
  if (end > SYNODIC_MONTH_DAYS) {
    return { id: 'moon', key: 'insight.fun.newMoon', weight: 4 };
  }
  return null;
};

export const FUN_FACT_RULES: FunFactRule[] = [
  sunriseShift,
  sunsetShift,
  daylightChange,
  solstice,
  polar,
  sunshine,
  extremeDay,
  windChill,
  snowCover,
  muggy,
  pressureDrop,
  clearNight,
  moon,
];

/** Alle zutreffenden Fun Facts, für Tests und die Auswahl */
export function eligibleFunFacts(ctx: InsightContext): FunFact[] {
  return FUN_FACT_RULES.map((rule) => rule(ctx)).filter((fact): fact is FunFact => fact !== null);
}

export function pickFunFact(ctx: InsightContext): Insight | null {
  const fact = seededWeightedPick(eligibleFunFacts(ctx), (f) => f.weight, `${ctx.seed}|fun`);
  if (!fact) {
    return null;
  }
  return {
    id: `fun-${fact.id}`,
    key: fact.key,
    params: fact.params,
    icon: 'lightbulb',
    score: 15,
    kind: 'funfact',
  };
}

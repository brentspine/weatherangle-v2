import { AirQualityHour } from '../../../core/models/air-quality.models';
import { WeatherWarning } from '../../../core/models/warning.models';
import { DailyWeather, Forecast, HourlyWeather } from '../../../core/models/weather.models';
import { buildInsightContext } from './insight-context';
import { InsightInput } from './insight.models';
import { buildInsights } from './insight-selector';
import { FACT_RULES } from './insight-rules';
import { eligibleFunFacts, moonAgeDays } from './fun-facts';
import { seededPick, seededRandom } from './seeded-random';

// Berlin im Winter: UTC+1
const OFFSET_SECONDS = 3600;
const DAYS = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const TODAY = '2026-12-14';

type HourPatch = (date: string, hour: number) => Partial<HourlyWeather>;
type DayPatch = (date: string) => Partial<DailyWeather>;

function makeForecast(
  hourPatch: HourPatch = () => ({}),
  dayPatch: DayPatch = () => ({}),
): Forecast {
  const daily: DailyWeather[] = DAYS.map((date, i) => ({
    time: date as unknown as Date,
    weatherCode: 3,
    temperatureMax: 5,
    temperatureMin: 1,
    sunrise: `${date}T08:1${i % 10}` as unknown as Date,
    sunset: `${date}T16:0${i % 10}` as unknown as Date,
    daylightDuration: 28_000 + i * 60,
    ...dayPatch(date),
  }));
  const hourly: HourlyWeather[] = DAYS.flatMap((date) =>
    Array.from({ length: 24 }, (_, hour) => ({
      time: `${date}T${String(hour).padStart(2, '0')}:00` as unknown as Date,
      weatherCode: 3,
      temperature: 3,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      precipitationProbability: 0,
      visibility: 20_000,
      windGusts10m: 20,
      cloudCover: 90,
      ...hourPatch(date, hour),
    })),
  );
  return {
    lat: 52.52,
    lon: 13.41,
    elevation: 38,
    generationTimeMs: 1,
    timezone: {
      timezone: 'Europe/Berlin',
      utcOffsetSeconds: OFFSET_SECONDS,
      timezoneAbbreviation: 'CET',
    },
    current: { time: `${TODAY}T08:30` as unknown as Date, weatherCode: 3, temperature: 3 },
    daily,
    hourly,
  };
}

/** Ortszeit "HH:mm" am angegebenen Tag in echte Millisekunden umrechnen */
function at(localTime: string, date = TODAY): number {
  return Date.parse(`${date}T${localTime}:00Z`) - OFFSET_SECONDS * 1000;
}

function input(overrides: Partial<InsightInput> = {}): InsightInput {
  return {
    forecast: makeForecast(),
    dayIso: TODAY,
    nowMs: at('08:30'),
    browserOffsetMinutes: 60,
    warnings: [],
    ...overrides,
  };
}

function keys(overrides: Partial<InsightInput> = {}): string[] {
  return buildInsights(input(overrides)).map((insight) => insight.key);
}

function warning(start: string, end: string): WeatherWarning {
  return {
    id: start,
    title: 'Glätte',
    eventType: null,
    severity: 'MODERATE',
    urgency: 'IMMEDIATE',
    certainty: 'LIKELY',
    areaName: null,
    description: null,
    instructions: [],
    start,
    end,
    sourceName: null,
    sourceUrl: null,
  };
}

describe('insights', () => {
  describe('context', () => {
    it('derives the frame from the location time, not the browser time', () => {
      // 23:30 UTC ist in Berlin schon der nächste Tag
      const ctx = buildInsightContext(
        input({ nowMs: Date.parse('2026-12-13T23:30:00Z'), dayIso: TODAY }),
      );
      expect(ctx?.frame).toBe('today');
      expect(ctx?.nowIso).toBe('2026-12-14T00:30');
    });

    it('marks tomorrow and later days', () => {
      expect(buildInsightContext(input({ dayIso: '2026-12-15' }))?.frame).toBe('tomorrow');
      expect(buildInsightContext(input({ dayIso: '2026-12-17' }))?.frame).toBe('later');
    });

    it('only keeps the remaining hours for today', () => {
      const ctx = buildInsightContext(input({ nowMs: at('20:10') }));
      expect(ctx?.relevantHours.length).toBe(4);
    });

    it('returns nothing for a day that is not part of the forecast', () => {
      expect(buildInsights(input({ dayIso: '2027-01-01' }))).toEqual([]);
    });
  });

  describe('headline', () => {
    it('greets by local time and describes today', () => {
      const [headline] = buildInsights(input());
      expect(headline.kind).toBe('headline');
      expect(headline.key).toMatch(/^insight\.headline\.today\./);
      expect(headline.params?.['greeting']).toEqual({ key: 'insight.greeting.morning' });
    });

    it('talks about the night when checking in late', () => {
      const [headline] = buildInsights(input({ nowMs: at('21:00') }));
      expect(headline.key).toBe('insight.headline.tonight');
      expect(headline.params?.['greeting']).toEqual({ key: 'insight.greeting.evening' });
    });

    it('uses tomorrow language for the next day', () => {
      const [headline] = buildInsights(input({ dayIso: '2026-12-15' }));
      expect(headline.key).toMatch(/^insight\.headline\.tomorrow\./);
    });

    it('uses weekday and date for later days', () => {
      const [headline] = buildInsights(input({ dayIso: '2026-12-17' }));
      expect(headline.key).toBe('insight.headline.later');
      expect(headline.params?.['weekday']).toEqual({ weekday: '2026-12-17' });
    });

    it('picks the temperature band from the max temperature', () => {
      const forecast = makeForecast(undefined, () => ({ temperatureMax: 30 }));
      const [headline] = buildInsights(input({ forecast, dayIso: '2026-12-17' }));
      expect(headline.params?.['adj']).toEqual({ key: 'insight.band.hot' });
    });
  });

  describe('warnings', () => {
    it('counts warnings overlapping the selected day', () => {
      const warnings = [
        warning('2026-12-14T06:00:00+01:00', '2026-12-14T12:00:00+01:00'),
        warning('2026-12-16T06:00:00+01:00', '2026-12-16T12:00:00+01:00'),
      ];
      expect(keys({ warnings })).toContain('insight.warnings.one');
      expect(keys({ warnings, dayIso: '2026-12-15' })).not.toContain('insight.warnings.one');
    });

    it('ignores warnings that already ended', () => {
      const warnings = [warning('2026-12-14T00:00:00+01:00', '2026-12-14T07:00:00+01:00')];
      expect(keys({ warnings })).not.toContain('insight.warnings.one');
    });

    it('uses the plural form', () => {
      const warnings = [
        warning('2026-12-14T06:00:00+01:00', '2026-12-14T12:00:00+01:00'),
        warning('2026-12-14T09:00:00+01:00', '2026-12-14T18:00:00+01:00'),
      ];
      const result = buildInsights(input({ warnings }));
      const item = result.find((i) => i.key === 'insight.warnings.many');
      expect(item?.params?.['count']).toBe(2);
    });

    it('says nothing when warnings are unknown', () => {
      expect(keys({ warnings: null }).some((k) => k.startsWith('insight.warnings'))).toBe(false);
    });
  });

  describe('snow', () => {
    it('is always mentioned, even next to many other facts', () => {
      const forecast = makeForecast(
        (date, hour) =>
          date === TODAY && hour >= 15
            ? { snowfall: 1, weatherCode: 73, windGusts10m: 80, temperature: -2 }
            : { visibility: date === TODAY && hour === 9 ? 500 : 20_000 },
        () => ({ uvIndexMax: 9 }),
      );
      expect(keys({ forecast })).toContain('insight.snow.from');
    });

    it('notices snow that is already falling', () => {
      const forecast = makeForecast((date, hour) =>
        date === TODAY && hour >= 8 && hour <= 12 ? { snowfall: 0.4, weatherCode: 71 } : {},
      );
      expect(keys({ forecast })).toContain('insight.snow.now');
    });
  });

  describe('rain', () => {
    it('names the start time and probability', () => {
      const forecast = makeForecast((date, hour) =>
        date === TODAY && hour >= 15 && hour <= 17
          ? { rain: 0.8, precipitation: 0.8, precipitationProbability: hour === 16 ? 80 : 60 }
          : {},
      );
      const rain = buildInsights(input({ forecast })).find((i) => i.id === 'rain');
      expect(rain?.key).toBe('insight.rain.from');
      expect(rain?.params).toEqual({ time: '15:00', prob: 80 });
    });

    it('says when ongoing rain stops', () => {
      const forecast = makeForecast((date, hour) =>
        date === TODAY && hour <= 11
          ? { rain: 1, precipitation: 1, precipitationProbability: 90 }
          : {},
      );
      const rain = buildInsights(input({ forecast })).find((i) => i.id === 'rain');
      expect(rain?.key).toBe('insight.rain.until');
      expect(rain?.params).toEqual({ time: '12:00' });
    });

    it('reports dry weather until tomorrow morning', () => {
      const forecast = makeForecast((date, hour) =>
        date === '2026-12-15' && hour >= 7
          ? { rain: 1, precipitation: 1, precipitationProbability: 90 }
          : {},
      );
      const result = buildInsights(input({ forecast, nowMs: at('19:00') }));
      expect(result.map((i) => i.key)).toContain('insight.rain.dryUntilTomorrow.morning');
    });

    it('describes a rain window on other days', () => {
      const forecast = makeForecast((date, hour) =>
        date === '2026-12-16' && hour >= 9 && hour <= 13
          ? { rain: 1, precipitation: 1, precipitationProbability: 70 }
          : {},
      );
      const rain = buildInsights(input({ forecast, dayIso: '2026-12-16' })).find(
        (i) => i.id === 'rain',
      );
      expect(rain?.key).toBe('insight.rain.window');
      expect(rain?.params).toEqual({ from: '09:00', until: '14:00', prob: 70 });
    });
  });

  it('ignores small amounts when the probability is low', () => {
    const forecast = makeForecast((date, hour) =>
      date === '2026-12-16' && hour <= 1
        ? { rain: 0.2, precipitation: 0.2, precipitationProbability: 0 }
        : {},
    );
    const rain = buildInsights(input({ forecast, dayIso: '2026-12-16' })).find(
      (i) => i.id === 'rain',
    );
    expect(rain?.key).toBe('insight.rain.dryDay');
  });

  it('calls scattered wet hours showers on and off', () => {
    const forecast = makeForecast((date, hour) =>
      date === '2026-12-16' && [6, 12, 18].includes(hour)
        ? { showers: 0.5, precipitation: 0.5, precipitationProbability: 40 }
        : {},
    );
    const rain = buildInsights(input({ forecast, dayIso: '2026-12-16' })).find(
      (i) => i.id === 'rain',
    );
    expect(rain?.key).toBe('insight.rain.onAndOff');
  });

  describe('frost and fog', () => {
    it('warns about morning frost on the commute', () => {
      const forecast = makeForecast((date, hour) =>
        date === '2026-12-15' && hour <= 9 ? { temperature: -3 } : {},
      );
      expect(keys({ forecast, dayIso: '2026-12-15' })).toContain('insight.frost.morning');
    });

    it('mentions a frosty night with icy roads when checking in late', () => {
      const forecast = makeForecast((date, hour) =>
        (date === TODAY && hour >= 22) || (date === '2026-12-15' && hour <= 9)
          ? { temperature: -2 }
          : {},
      );
      expect(keys({ forecast, nowMs: at('21:00') })).toContain('insight.frostNight.roads');
    });

    it('detects black ice after rain', () => {
      const forecast = makeForecast((date, hour) => {
        if (date !== TODAY) return {};
        if (hour === 12) return { rain: 1, precipitation: 1 };
        if (hour >= 14) return { temperature: 0.5 };
        return {};
      });
      expect(keys({ forecast })).toContain('insight.blackIce');
    });

    it('warns about fog during the day', () => {
      const forecast = makeForecast((date, hour) =>
        date === '2026-12-16' && hour >= 6 && hour <= 9 ? { weatherCode: 45 } : {},
      );
      const fog = buildInsights(input({ forecast, dayIso: '2026-12-16' })).find(
        (i) => i.id === 'fog',
      );
      expect(fog?.params).toEqual({ from: '06:00', until: '10:00' });
      expect(fog?.mandatory).toBe(true);
    });
  });

  describe('optional facts', () => {
    it('only mentions wind above the threshold', () => {
      const calm = makeForecast(undefined, () => ({ windGustsMax: 40 }));
      const gusty = makeForecast(undefined, () => ({ windGustsMax: 60 }));
      expect(keys({ forecast: calm, dayIso: '2026-12-16' })).not.toContain('insight.wind.gusty');
      expect(keys({ forecast: gusty, dayIso: '2026-12-16' })).toContain('insight.wind.gustyNoTime');
    });

    it('skips UV for today once the peak has passed', () => {
      const forecast = makeForecast(undefined, () => ({ uvIndexMax: 7 }));
      expect(keys({ forecast })).toContain('insight.uv.high');
      expect(keys({ forecast, nowMs: at('16:00') })).not.toContain('insight.uv.high');
    });

    it('compares with yesterday only in the morning', () => {
      const forecast = makeForecast((date) => (date === '2026-12-13' ? { temperature: -2 } : {}));
      expect(keys({ forecast })).toContain('insight.yesterday.warmer');
      expect(keys({ forecast, nowMs: at('14:00') })).not.toContain('insight.yesterday.warmer');
    });

    it('previews tomorrow in the evening', () => {
      expect(keys({ nowMs: at('19:00') })).toContain('insight.tomorrowPreview');
      expect(keys()).not.toContain('insight.tomorrowPreview');
    });

    it('shows local time only for a clearly different timezone', () => {
      expect(keys({ browserOffsetMinutes: 0 })).not.toContain('insight.localTime');
      expect(keys({ browserOffsetMinutes: -300 })).toContain('insight.localTime');
    });

    it('keeps at most four facts besides mandatory ones', () => {
      const forecast = makeForecast(
        (date, hour) =>
          date === '2026-12-16' && hour >= 9 && hour <= 13 ? { rain: 1, precipitation: 1 } : {},
        () => ({ windGustsMax: 70, uvIndexMax: 8, temperatureMax: 20, temperatureMin: 2 }),
      );
      const facts = buildInsights(input({ forecast, dayIso: '2026-12-16' })).filter(
        (i) => i.kind === 'fact',
      );
      expect(facts.length).toBeLessThanOrEqual(4);
    });
  });

  describe('filler and fun facts', () => {
    it('adds the sunset countdown when there is little to say', () => {
      const result = buildInsights(input({ nowMs: at('13:00') }));
      const sun = result.find((i) => i.kind === 'filler');
      expect(sun?.key).toBe('insight.sunsetIn');
      expect(sun?.params).toEqual({ duration: { minutes: 181 } });
    });

    it('skips the filler when enough facts exist', () => {
      const forecast = makeForecast(
        (date, hour) =>
          date === '2026-12-16' && hour >= 9 && hour <= 13 ? { rain: 1, precipitation: 1 } : {},
        () => ({ windGustsMax: 70, uvIndexMax: 8 }),
      );
      const result = buildInsights(input({ forecast, dayIso: '2026-12-16' }));
      expect(result.some((i) => i.kind === 'filler')).toBe(false);
    });

    it('picks the same fun fact on every recompute', () => {
      const first = buildInsights(input()).find((i) => i.kind === 'funfact');
      const second = buildInsights(input({ nowMs: at('08:31') })).find((i) => i.kind === 'funfact');
      expect(first).toBeDefined();
      expect(second).toEqual(first);
    });

    it('knows that the sun rises later tomorrow', () => {
      const ctx = buildInsightContext(input({ dayIso: '2026-12-15' }))!;
      const ids = eligibleFunFacts(ctx).map((f) => f.key);
      expect(ids).toContain('insight.fun.sunrise.later.tomorrow');
    });

    it('detects the shortest day of the year', () => {
      const lengths: Record<string, number> = {
        '2026-12-15': 28_100,
        '2026-12-16': 28_000,
        '2026-12-17': 28_050,
      };
      const forecast = makeForecast(undefined, (date) => ({
        daylightDuration: lengths[date] ?? 29_000,
      }));
      const ctx = buildInsightContext(input({ forecast, dayIso: '2026-12-16' }))!;
      expect(eligibleFunFacts(ctx).map((f) => f.key)).toContain('insight.fun.shortestDay');
    });

    it('computes the moon age close to a known full moon', () => {
      // Vollmond am 25.01.2024 um 17:54 UTC
      const age = moonAgeDays(Date.parse('2024-01-25T17:54:00Z'));
      expect(Math.abs(age - 14.77)).toBeLessThan(1);
    });
  });

  describe('air quality and pollen', () => {
    function airQuality(aqiAt: (hour: number) => number | null): AirQualityHour[] {
      return Array.from({ length: 24 }, (_, hour) => ({
        time: `${TODAY}T${String(hour).padStart(2, '0')}:00`,
        europeanAqi: aqiAt(hour),
        pm25: null,
        pm10: null,
        ozone: null,
        nitrogenDioxide: null,
        pollen: { alder: null, birch: null, grass: null, mugwort: null, olive: null, ragweed: null },
      }));
    }

    function find(overrides: Partial<InsightInput>, id: string) {
      const ctx = buildInsightContext(input(overrides))!;
      return FACT_RULES.map((rule) => rule(ctx)).find((insight) => insight?.id === id) ?? null;
    }

    it('reports poor air quality at the upcoming peak', () => {
      const aq = find({ airQuality: airQuality((h) => (h === 17 ? 65 : 30)) }, 'airQuality');
      expect(aq?.key).toBe('insight.airQuality.poor');
      expect(aq?.params).toEqual({ time: '17:00' });
      expect(aq?.caution).toBe(false);
    });

    it('ignores a bad hour that already passed today', () => {
      expect(find({ airQuality: airQuality((h) => (h === 6 ? 90 : 30)) }, 'airQuality')).toBeNull();
    });

    it('marks very poor air quality as caution', () => {
      const aq = find({ airQuality: airQuality(() => 85) }, 'airQuality');
      expect(aq?.key).toBe('insight.airQuality.veryPoor');
      expect(aq?.caution).toBe(true);
    });

    it('stays silent without air quality data', () => {
      expect(find({ airQuality: null }, 'airQuality')).toBeNull();
    });

    it('points to the warnings card for pollen alerts of the selected day', () => {
      const one = find({ pollenAlertDays: [{ type: 'GRASS', days: [TODAY] }] }, 'pollen');
      expect(one?.key).toBe('insight.pollen.one');
      expect(one?.params).toEqual({ type: { key: 'pollen.type.grass' } });

      const many = find(
        {
          pollenAlertDays: [
            { type: 'GRASS', days: [TODAY] },
            { type: 'BIRCH', days: [TODAY] },
          ],
        },
        'pollen',
      );
      expect(many?.params).toEqual({ count: 2 });

      expect(find({ pollenAlertDays: [{ type: 'GRASS', days: ['2026-12-15'] }] }, 'pollen')).toBeNull();
    });
  });

  describe('seeded random', () => {
    it('is stable and within range', () => {
      expect(seededRandom('a')).toBe(seededRandom('a'));
      expect(seededRandom('a')).toBeGreaterThanOrEqual(0);
      expect(seededRandom('a')).toBeLessThan(1);
      expect(seededPick([1, 2, 3], 'seed')).toBe(seededPick([1, 2, 3], 'seed'));
      expect(seededPick([], 'seed')).toBeUndefined();
    });
  });
});

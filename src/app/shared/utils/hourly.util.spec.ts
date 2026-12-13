import { HourlyWeather } from '../../core/models/weather.models';
import { currentHourIndex, hourLabel, hoursForDay, isDaytime } from './hourly.util';

function hour(time: string): HourlyWeather {
  return { time: time as unknown as Date, weatherCode: 0 };
}

describe('hourly.util', () => {
  const hourly = [
    hour('2026-12-13T22:00'),
    hour('2026-12-13T23:00'),
    hour('2026-12-14T00:00'),
    hour('2026-12-14T01:00'),
  ];

  it('filters the hours of a single day', () => {
    expect(hoursForDay(hourly, '2026-12-14').map((h) => h.time)).toEqual([
      '2026-12-14T00:00',
      '2026-12-14T01:00',
    ]);
  });

  it('finds the current hour from a quarter hour timestamp', () => {
    expect(currentHourIndex(hourly, '2026-12-13T23:45')).toBe(1);
  });

  it('returns null when the current hour is not part of the list', () => {
    expect(currentHourIndex(hoursForDay(hourly, '2026-12-14'), '2026-12-13T23:45')).toBeNull();
    expect(currentHourIndex(hourly, undefined)).toBeNull();
  });

  it('detects daytime by the hour timestamp', () => {
    expect(isDaytime('2026-12-13T07:00', '2026-12-13T07:20', '2026-12-13T16:10')).toBe(false);
    expect(isDaytime('2026-12-13T08:00', '2026-12-13T07:20', '2026-12-13T16:10')).toBe(true);
    expect(isDaytime('2026-12-13T16:00', '2026-12-13T07:20', '2026-12-13T16:10')).toBe(true);
    expect(isDaytime('2026-12-13T17:00', '2026-12-13T07:20', '2026-12-13T16:10')).toBe(false);
    expect(isDaytime('2026-12-13T03:00', undefined, undefined)).toBe(true);
  });

  it('extracts the hour label', () => {
    expect(hourLabel('2026-12-13T07:00')).toBe('07:00');
  });
});

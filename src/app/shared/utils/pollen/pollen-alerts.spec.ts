import { AirQualityHour, PollenValues } from '../../../core/models/air-quality.models';
import { buildPollenAlerts, levelFor, pollenTypesForDay } from './pollen-alerts';

// Berlin im Sommer: UTC+2
const OFFSET_MINUTES = 120;
const NOW = Date.parse('2026-05-01T08:00:00Z'); // 10:00 Ortszeit

function hours(days: string[], pollen: (day: string, hour: number) => Partial<PollenValues>): AirQualityHour[] {
  return days.flatMap((day) =>
    Array.from({ length: 24 }, (_, hour) => ({
      time: `${day}T${String(hour).padStart(2, '0')}:00`,
      europeanAqi: 20,
      pm25: null,
      pm10: null,
      ozone: null,
      nitrogenDioxide: null,
      pollen: {
        alder: null,
        birch: null,
        grass: null,
        mugwort: null,
        olive: null,
        ragweed: null,
        ...pollen(day, hour),
      },
    })),
  );
}

describe('pollen alerts', () => {
  it('maps daily means to the MeteoSwiss classes per type', () => {
    expect(levelFor('GRASS', 19)).toBeNull();
    expect(levelFor('GRASS', 20)).toBe('MINOR');
    expect(levelFor('GRASS', 50)).toBe('MODERATE');
    expect(levelFor('GRASS', 150)).toBe('SEVERE');
    expect(levelFor('RAGWEED', 11)).toBe('MODERATE');
    // Olive kennt keine Klasse "sehr stark"
    expect(levelFor('OLIVE', 5000)).toBe('MODERATE');
  });

  it('builds one alert per type with the worst day and the affected days', () => {
    const grass: Record<string, number> = { '2026-05-01': 30, '2026-05-02': 80, '2026-05-03': 5 };
    const result = buildPollenAlerts({
      hours: hours(['2026-04-30', '2026-05-01', '2026-05-02', '2026-05-03'], (day) => ({
        grass: grass[day] ?? 500,
        birch: 1,
      })),
      types: ['GRASS', 'BIRCH'],
      offsetMinutes: OFFSET_MINUTES,
      nowMs: NOW,
    });

    expect(result.noData).toBe(false);
    expect(result.todayIso).toBe('2026-05-01');
    expect(result.alerts).toHaveLength(1);
    const alert = result.alerts[0];
    expect(alert.type).toBe('GRASS');
    expect(alert.severity).toBe('MODERATE');
    expect(alert.firstDay).toBe('2026-05-01');
    expect(alert.lastDay).toBe('2026-05-02');
    expect(alert.days.map((d) => d.level)).toEqual(['MINOR', 'MODERATE']);
    expect(pollenTypesForDay(result.alerts, '2026-05-02')).toEqual(['GRASS']);
  });

  it('uses the daily mean, so a single peak hour does not trigger an alert', () => {
    const result = buildPollenAlerts({
      hours: hours(['2026-05-01'], (_, hour) => ({ birch: hour === 14 ? 200 : 2 })),
      types: ['BIRCH'],
      offsetMinutes: OFFSET_MINUTES,
      nowMs: NOW,
    });
    expect(result.alerts).toEqual([]);
  });

  it('skips days with too few hourly values at the end of the forecast', () => {
    const result = buildPollenAlerts({
      hours: hours(['2026-05-01'], (_, hour) => ({ grass: hour < 6 ? 400 : null })),
      types: ['GRASS'],
      offsetMinutes: OFFSET_MINUTES,
      nowMs: NOW,
    });
    expect(result.alerts).toEqual([]);
    expect(result.noData).toBe(false);
  });

  it('reports noData when the selected types have no values at all', () => {
    const result = buildPollenAlerts({
      hours: hours(['2026-05-01'], () => ({ birch: 50 })),
      types: ['RAGWEED'],
      offsetMinutes: OFFSET_MINUTES,
      nowMs: NOW,
    });
    expect(result.noData).toBe(true);
  });

  it('does nothing without selected types', () => {
    const result = buildPollenAlerts({ hours: [], types: [], offsetMinutes: 0, nowMs: NOW });
    expect(result).toEqual({ alerts: [], noData: false, todayIso: '2026-05-01' });
  });
});

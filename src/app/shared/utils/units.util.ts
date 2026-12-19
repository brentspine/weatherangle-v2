// Alle Daten bleiben intern metrisch, umgerechnet wird nur bei der Anzeige

export type UnitSystem = 'metric' | 'imperial';

export type MetricUnit =
  | 'time'
  | 'durationSeconds'
  | 'kmh'
  | 'mm'
  | 'cm'
  | 'percent'
  | 'index'
  | 'celsius'
  | 'hPa'
  | 'km'
  | 'mjm2'
  | 'hours'
  | 'text';

// Einheiten, die in Sätzen (Insights) als Zahl mit Einheit vorkommen
export type MeasureUnit = 'temp' | 'tempDelta' | 'speed' | 'cm' | 'mm' | 'pressure';

const KMH_PER_MPH = 1.609344;
const MM_PER_INCH = 25.4;
const HPA_PER_INHG = 33.8639;
const M_PER_MILE = 1609.344;

export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9) / 5 + 32;
}

export function formatMetric(
  value: number | string | Date | undefined | null,
  unit: MetricUnit,
  system: UnitSystem = 'metric',
): string {
  if (value === undefined || value === null) {
    return '–';
  }
  const imperial = system === 'imperial';

  switch (unit) {
    case 'time':
      return formatTime(new Date(value));
    case 'durationSeconds':
      return formatDuration(Number(value));
    case 'kmh':
      return imperial
        ? `${round(Number(value) / KMH_PER_MPH)} mph`
        : `${round(value)} km/h`;
    case 'mm':
      return imperial
        ? `${roundTo(Number(value) / MM_PER_INCH, 2)} in`
        : `${roundTo(value, 1)} mm`;
    case 'cm':
      return imperial
        ? `${roundTo((Number(value) * 10) / MM_PER_INCH, 1)} in`
        : `${roundTo(value, 1)} cm`;
    case 'percent':
      return `${round(value)} %`;
    case 'celsius':
      return `${round(imperial ? celsiusToFahrenheit(Number(value)) : value)}°`;
    case 'index':
      return `${round(value)}`;
    case 'hPa':
      return imperial
        ? `${roundTo(Number(value) / HPA_PER_INHG, 2)} inHg`
        : `${round(value)} hPa`;
    case 'km':
      // Sichtweite kommt in Metern
      return imperial
        ? `${roundTo(Number(value) / M_PER_MILE, 1)} mi`
        : `${roundTo(Number(value) / 1000, 1)} km`;
    case 'mjm2':
      return `${roundTo(value, 1)} MJ/m²`;
    case 'hours':
      return `${round(value)} h`;
    case 'text':
      return String(value);
  }
}

// Wert ohne Einheit, z.B. für die Stundenkarten, die die Einheit kleiner daneben setzen
export function convertSpeed(kmh: number, system: UnitSystem): number {
  return round(system === 'imperial' ? kmh / KMH_PER_MPH : kmh);
}

export function speedUnitLabel(system: UnitSystem): string {
  return system === 'imperial' ? 'mph' : 'km/h';
}

/**
 * Zahl mit Einheit für Sätze. Die Zahl wird über format (sprachabhängig) ausgegeben,
 * Temperaturen bekommen nur das Gradzeichen, wie im Rest der App.
 */
export function formatMeasure(
  value: number,
  unit: MeasureUnit,
  system: UnitSystem,
  format: (n: number) => string,
): string {
  const imperial = system === 'imperial';
  switch (unit) {
    case 'temp':
      return `${format(round(imperial ? celsiusToFahrenheit(value) : value))}°`;
    case 'tempDelta':
      // Differenz, deshalb ohne +32
      return `${format(round(imperial ? (value * 9) / 5 : value))}°`;
    case 'speed':
      return `${format(convertSpeed(value, system))} ${speedUnitLabel(system)}`;
    case 'cm':
      return imperial
        ? `${format(roundTo((value * 10) / MM_PER_INCH, 1))} in`
        : `${format(roundTo(value, 1))} cm`;
    case 'mm':
      return imperial
        ? `${format(roundTo(value / MM_PER_INCH, 2))} in`
        : `${format(roundTo(value, 1))} mm`;
    case 'pressure':
      return imperial
        ? `${format(roundTo(value / HPA_PER_INHG, 2))} inHg`
        : `${format(round(value))} hPa`;
  }
}

// Zeitzonen der Länder, die im Alltag imperial messen (USA, Liberia, Myanmar), inklusive alter Aliase
const IMPERIAL_TIME_ZONE_PREFIXES = ['US/', 'America/Indiana/', 'America/Kentucky/', 'America/North_Dakota/'];
const IMPERIAL_TIME_ZONES = new Set([
  'America/New_York',
  'America/Detroit',
  'America/Chicago',
  'America/Menominee',
  'America/Denver',
  'America/Boise',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'America/Juneau',
  'America/Sitka',
  'America/Metlakatla',
  'America/Yakutat',
  'America/Nome',
  'America/Adak',
  'America/Atka',
  'America/Fort_Wayne',
  'America/Indianapolis',
  'America/Knox_IN',
  'America/Louisville',
  'America/Shiprock',
  'Navajo',
  'Pacific/Honolulu',
  'Africa/Monrovia',
  'Asia/Yangon',
  'Asia/Rangoon',
]);
const IMPERIAL_REGIONS = new Set(['US', 'LR', 'MM']);

/**
 * Schätzt das Einheitensystem aus dem ungefähren Standort. Die Zeitzone des Geräts verrät das Land
 * ohne Netzwerkanfrage oder Berechtigung und ist verlässlicher als die Sprache, denn viele Nutzer
 * außerhalb der USA haben ein Gerät auf en-US. Die Sprachregion zählt nur, wenn keine Zeitzone da ist.
 */
export function defaultUnitSystem(
  timeZone: string | null | undefined,
  languages: readonly string[] = [],
): UnitSystem {
  if (timeZone) {
    const imperial =
      IMPERIAL_TIME_ZONES.has(timeZone) ||
      IMPERIAL_TIME_ZONE_PREFIXES.some((prefix) => timeZone.startsWith(prefix));
    return imperial ? 'imperial' : 'metric';
  }
  const region = languages[0]?.split('-')[1]?.toUpperCase();
  return region && IMPERIAL_REGIONS.has(region) ? 'imperial' : 'metric';
}

function formatTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m`;
}

function round(value: number | string | Date): number {
  // + 0 verhindert die Ausgabe von "-0"
  return Math.round(Number(value)) + 0;
}

function roundTo(value: number | string | Date, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(Number(value) * factor) / factor + 0;
}

import { TranslationKey } from '../../core/services/i18n.service';

// WMO Wettercodes laut Open-Meteo Dokumentation
const KNOWN_WMO_CODES = new Set([
  0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95,
  96, 99,
]);

export function weatherCodeKey(code: number): TranslationKey {
  return KNOWN_WMO_CODES.has(code) ? (`wmo.${code}` as TranslationKey) : 'wmo.unknown';
}

const COMPASS_KEYS: TranslationKey[] = [
  'compass.n',
  'compass.ne',
  'compass.e',
  'compass.se',
  'compass.s',
  'compass.sw',
  'compass.w',
  'compass.nw',
];

/** Himmelsrichtung, aus der der Wind kommt (meteorologische Konvention) */
export function compassKey(degrees: number): TranslationKey {
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_KEYS[Math.round(normalized / 45) % 8];
}

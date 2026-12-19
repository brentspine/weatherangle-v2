import { PollenType, PollenValues } from '../../../core/models/air-quality.models';

/**
 * Untergrenzen in Pollen pro m³, verglichen mit dem Tagesmittel (so sind die Skalen definiert).
 * Die unterste Klasse ("schwach") löst keine Warnung aus.
 *
 * Quellen:
 * - Erle, Birke, Gräser, Beifuß, Ambrosia: MeteoSchweiz, "Belastungsklassen der allergenen Pollenarten"
 *   (mässig / stark / sehr stark), https://www.meteoswiss.admin.ch/dam/jcr:43b4f361-8bc1-4af7-a232-c126de0f2f80/Belastungsklassen-der-allergenen-Pollenarten_E.pdf
 * - Olive: Spanisches Aerobiologie-Netz REA (moderat ab 51, hoch über 200). Eine Klasse
 *   "sehr hoch" gibt es dort nicht, deshalb kein SEVERE.
 *
 * Abbildung auf WarningSeverity: mässig = MINOR, stark = MODERATE, sehr stark = SEVERE
 */
export interface PollenThresholds {
  minor: number;
  moderate: number;
  severe: number | null;
}

export const POLLEN_THRESHOLDS: Record<PollenType, PollenThresholds> = {
  ALDER: { minor: 11, moderate: 70, severe: 250 },
  BIRCH: { minor: 11, moderate: 70, severe: 300 },
  GRASS: { minor: 20, moderate: 50, severe: 150 },
  MUGWORT: { minor: 6, moderate: 15, severe: 50 },
  RAGWEED: { minor: 6, moderate: 11, severe: 40 },
  OLIVE: { minor: 51, moderate: 201, severe: null },
};

// Ein Tag zählt nur mit genug Stundenwerten, sonst wäre das Mittel am Rand der Vorhersage wackelig
export const MIN_HOURS_PER_DAY = 12;

export const POLLEN_FIELD: Record<PollenType, keyof PollenValues> = {
  ALDER: 'alder',
  BIRCH: 'birch',
  GRASS: 'grass',
  MUGWORT: 'mugwort',
  OLIVE: 'olive',
  RAGWEED: 'ragweed',
};

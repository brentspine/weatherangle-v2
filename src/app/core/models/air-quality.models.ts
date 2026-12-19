// Spiegelt AirQualityResponse aus dem Backend (GET /weather/air-quality)

export const POLLEN_TYPES = ['ALDER', 'BIRCH', 'GRASS', 'MUGWORT', 'OLIVE', 'RAGWEED'] as const;
export type PollenType = (typeof POLLEN_TYPES)[number];

// Körner pro m³, null außerhalb Europas oder außerhalb der Saison
export interface PollenValues {
  alder: number | null;
  birch: number | null;
  grass: number | null;
  mugwort: number | null;
  olive: number | null;
  ragweed: number | null;
}

export interface AirQualityHour {
  time: string;
  europeanAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  nitrogenDioxide: number | null;
  pollen: PollenValues;
}

export interface AirQualityResponse {
  lat: number;
  lon: number;
  timezone: { timezone: string; utcOffsetSeconds: number; timezoneAbbreviation: string };
  current?: { time: string; europeanAqi: number | null };
  hourly: AirQualityHour[];
}

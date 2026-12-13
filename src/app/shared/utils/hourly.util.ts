import { HourlyWeather } from '../../core/models/weather.models';

// Alle Zeiten kommen von Open-Meteo (timezone=auto) als lokale ISO-Strings ohne Offset, z.B. "2026-12-13T14:00".
// Deshalb wird hier per String verglichen statt über Date, sonst würde die Zeitzone des Browsers reinpfuschen.

function isoOf(value: Date | string | undefined | null): string {
  return value === undefined || value === null ? '' : String(value);
}

/** Die Stunden eines Tages (dayIso z.B. "2026-12-13") */
export function hoursForDay(hourly: HourlyWeather[], dayIso: Date | string): HourlyWeather[] {
  const day = isoOf(dayIso).slice(0, 10);
  return hourly.filter((hour) => isoOf(hour.time).startsWith(day));
}

/** Index der aktuellen Stunde innerhalb von hours oder null, wenn sie nicht enthalten ist */
export function currentHourIndex(
  hours: HourlyWeather[],
  currentIso: Date | string | undefined,
): number | null {
  const current = isoOf(currentIso).slice(0, 13);
  if (current.length < 13) {
    return null;
  }
  const index = hours.findIndex((hour) => isoOf(hour.time).slice(0, 13) === current);
  return index === -1 ? null : index;
}

/** Ob die Stunde zwischen Sonnenaufgang und Sonnenuntergang liegt. Ohne Sonnendaten wird Tag angenommen. */
export function isDaytime(
  hourIso: Date | string,
  sunrise: Date | string | undefined,
  sunset: Date | string | undefined,
): boolean {
  const rise = isoOf(sunrise);
  const set = isoOf(sunset);
  if (!rise || !set) {
    return true;
  }
  // Open-Meteo Stundenwerte gelten für den Zeitpunkt selbst, z.B. 07:00 bei Aufgang um 07:20 ist noch Nacht
  const hour = isoOf(hourIso).slice(0, 16);
  return hour >= rise && hour < set;
}

/** Uhrzeit "HH:mm" direkt aus dem ISO-String */
export function hourLabel(hourIso: Date | string): string {
  return isoOf(hourIso).slice(11, 16);
}

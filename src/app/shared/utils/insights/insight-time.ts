// Open-Meteo liefert Ortszeiten ohne Offset ("2026-12-14T08:12"). Für Differenzen werden sie
// einfach als UTC gelesen, so spielt die Zeitzone des Browsers nie hinein.

export function isoOf(value: Date | string | undefined | null): string {
  return value === undefined || value === null ? '' : String(value);
}

export function dateOf(value: Date | string | undefined | null): string {
  return isoOf(value).slice(0, 10);
}

/** Ortszeit als "YYYY-MM-DDTHH:mm" */
export function localIso(nowMs: number, offsetMinutes: number): string {
  return new Date(nowMs + offsetMinutes * 60_000).toISOString().slice(0, 16);
}

export function addDays(dayIso: string, days: number): string {
  const date = new Date(`${dayIso}T00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Minuten seit Epoch, die Ortszeit als UTC gelesen. NaN bei ungültigem Wert */
export function minutesOf(value: Date | string | undefined | null): number {
  const iso = isoOf(value);
  if (!iso) {
    return NaN;
  }
  return Date.parse(`${iso.length === 10 ? `${iso}T00:00` : iso.slice(0, 16)}Z`) / 60_000;
}

/** Stunde inklusive Minutenanteil, z.B. 14.5 */
export function hourOf(value: Date | string | undefined | null): number {
  const iso = isoOf(value);
  return Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60;
}

/** Minuten seit Mitternacht */
export function minuteOfDay(value: Date | string | undefined | null): number {
  return Math.round(hourOf(value) * 60);
}

/** Beginn eines Ortstages als echter UTC Zeitstempel in Millisekunden */
export function dayStartUtcMs(dayIso: string, offsetMinutes: number): number {
  return Date.parse(`${dayIso}T00:00Z`) - offsetMinutes * 60_000;
}

/** Uhrzeit eine Stunde nach der angegebenen Stunde, Mitternacht als "00:00" */
export function hourEndLabel(value: Date | string): string {
  const next = (Number(isoOf(value).slice(11, 13)) + 1) % 24;
  return `${String(next).padStart(2, '0')}:00`;
}

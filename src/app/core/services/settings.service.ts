import { Injectable, signal } from '@angular/core';
import { defaultUnitSystem, UnitSystem } from '../../shared/utils/units.util';
import { POLLEN_TYPES, PollenType } from '../models/air-quality.models';

// grid: Nominatim-Reverse auf einem Raster plus feste Liste großer Städte
// overpass: Siedlungsabfrage über den Overpass interpreter
export type NearbySource = 'grid' | 'overpass';

const NEARBY_SOURCE_STORAGE_KEY = 'weatherangle.nearbySource';
const DEFAULT_NEARBY_SOURCE: NearbySource = 'grid';

const UNIT_SYSTEM_STORAGE_KEY = 'weatherangle.unitSystem';
const POLLEN_TYPES_STORAGE_KEY = 'weatherangle.pollenTypes';

// Reine Client-Einstellungen, liegen im localStorage und gelten auch ohne Login
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _nearbySource = signal<NearbySource>(this.readNearbySource());
  private readonly _unitSystem = signal<UnitSystem>(this.readUnitSystem());
  private readonly _pollenTypes = signal<readonly PollenType[]>(this.readPollenTypes());

  readonly nearbySource = this._nearbySource.asReadonly();
  readonly unitSystem = this._unitSystem.asReadonly();
  // Gesundheitsdaten: bleiben lokal, aufs Konto nur über PollenSyncService mit Einwilligung
  readonly pollenTypes = this._pollenTypes.asReadonly();

  setNearbySource(source: NearbySource): void {
    this._nearbySource.set(source);
    this.write(NEARBY_SOURCE_STORAGE_KEY, source);
  }

  setUnitSystem(system: UnitSystem): void {
    this._unitSystem.set(system);
    this.write(UNIT_SYSTEM_STORAGE_KEY, system);
  }

  setPollenTypes(types: readonly PollenType[]): void {
    // Feste Reihenfolge, damit gleiche Auswahl auch gleich aussieht
    const normalized = POLLEN_TYPES.filter((type) => types.includes(type));
    this._pollenTypes.set(normalized);
    this.write(POLLEN_TYPES_STORAGE_KEY, JSON.stringify(normalized));
  }

  private readPollenTypes(): PollenType[] {
    const stored = this.read(POLLEN_TYPES_STORAGE_KEY);
    if (!stored) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed)
        ? POLLEN_TYPES.filter((type) => parsed.includes(type))
        : [];
    } catch {
      return [];
    }
  }

  private readNearbySource(): NearbySource {
    const stored = this.read(NEARBY_SOURCE_STORAGE_KEY);
    return stored === 'grid' || stored === 'overpass' ? stored : DEFAULT_NEARBY_SOURCE;
  }

  private readUnitSystem(): UnitSystem {
    const stored = this.read(UNIT_SYSTEM_STORAGE_KEY);
    if (stored === 'metric' || stored === 'imperial') {
      return stored;
    }
    return defaultUnitSystem(
      this.deviceTimeZone(),
      typeof navigator === 'undefined' ? [] : (navigator.languages ?? []),
    );
  }

  private deviceTimeZone(): string | undefined {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return undefined;
    }
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Speicher voll oder gesperrt, dann gilt der Wert nur für diese Sitzung
    }
  }
}

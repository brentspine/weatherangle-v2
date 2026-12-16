import { Injectable, signal } from '@angular/core';

// grid: Nominatim-Reverse auf einem Raster plus feste Liste großer Städte
// overpass: Siedlungsabfrage über den Overpass interpreter
export type NearbySource = 'grid' | 'overpass';

const NEARBY_SOURCE_STORAGE_KEY = 'weatherangle.nearbySource';
const DEFAULT_NEARBY_SOURCE: NearbySource = 'grid';

// Reine Client-Einstellungen, liegen im localStorage und gelten auch ohne Login
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _nearbySource = signal<NearbySource>(this.readNearbySource());

  readonly nearbySource = this._nearbySource.asReadonly();

  setNearbySource(source: NearbySource): void {
    this._nearbySource.set(source);
    try {
      localStorage.setItem(NEARBY_SOURCE_STORAGE_KEY, source);
    } catch {
      // Speicher voll oder gesperrt, dann gilt der Wert nur für diese Sitzung
    }
  }

  private readNearbySource(): NearbySource {
    try {
      const stored = localStorage.getItem(NEARBY_SOURCE_STORAGE_KEY);
      return stored === 'grid' || stored === 'overpass' ? stored : DEFAULT_NEARBY_SOURCE;
    } catch {
      return DEFAULT_NEARBY_SOURCE;
    }
  }
}

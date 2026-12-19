import { Injectable } from '@angular/core';
import { Location } from '../models/location.models';

// So lange nach dem Verlassen einer Ortsseite führt das Logo noch dorthin zurück
export const LAST_PLACE_TTL_MS = 3 * 60 * 1000;

export interface LogoTarget {
  url: string;
  location?: Location;
}

interface LastPlace {
  url: string;
  location: Location;
  // null, solange die Ortsseite noch angezeigt wird
  leftAt: number | null;
}

// Merkt sich die zuletzt angesehene Ortsseite, damit das Logo kurz danach dorthin zurückführt
@Injectable({
  providedIn: 'root',
})
export class LastPlaceService {
  private lastPlace: LastPlace | null = null;

  remember(url: string, location: Location): void {
    this.lastPlace = { url, location, leftAt: null };
  }

  leave(): void {
    if (this.lastPlace && this.lastPlace.leftAt === null) {
      this.lastPlace.leftAt = Date.now();
    }
  }

  clear(): void {
    this.lastPlace = null;
  }

  // Erster Klick führt zurück zum Ort, ein Klick auf der Ortsseite selbst leert den Cache
  logoTarget(currentUrl: string): LogoTarget {
    const entry = this.lastPlace;
    if (entry && !isPlacesUrl(currentUrl) && this.isFresh(entry)) {
      return { url: entry.url, location: entry.location };
    }
    this.clear();
    return { url: '/' };
  }

  private isFresh(entry: LastPlace): boolean {
    return entry.leftAt === null || Date.now() - entry.leftAt < LAST_PLACE_TTL_MS;
  }
}

function isPlacesUrl(url: string): boolean {
  return url.startsWith('/places/');
}

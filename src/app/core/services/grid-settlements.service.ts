import { Injectable, inject } from '@angular/core';
import {
  EMPTY,
  Observable,
  catchError,
  concat,
  concatMap,
  from,
  ignoreElements,
  of,
  scan,
  startWith,
  timer,
} from 'rxjs';
import { MAJOR_CITIES } from '../data/major-cities';
import { Location } from '../models/location.models';
import { BoundingBox, NearbySettlement } from '../models/overpass.models';
import { LocationService } from './location.service';
import { Language } from './i18n.service';
import { bboxDiagonalKm } from './overpass.service';
import { haversineKm } from '../../shared/utils/geo.util';

// Ab dieser Diagonale nur noch die feste Städteliste, Rasterabfragen wären zu grob und zu viele
export const MAX_GRID_DIAGONAL_KM = 400;
// Oberhalb davon gar nichts, wie beim Overpass-Modus
export const MAX_CITIES_DIAGONAL_KM = 3000;
// Bis hierhin Nominatim zoom 12 (Ort/Ortsteil), darüber zoom 10 (Stadt)
const TOWN_ZOOM_MAX_DIAGONAL_KM = 60;
const TOWN_ZOOM = 12;
const CITY_ZOOM = 10;
// Grob so viele Rasterzellen pro Achse, Schrittweite wird auf Zweierpotenzen gerundet
const GRID_DIVISIONS = 3;
export const MAX_GRID_POINTS = 9;
// Nominatim Usage Policy: höchstens 1 Request pro Sekunde
const NOMINATIM_SPACING_MS = 1100;
// Rasterergebnisse so nah an einem vorhandenen Ort gelten als derselbe Ort (z.B. "Köln" vs. "Cologne")
const DUPLICATE_DISTANCE_KM = 3;

// Feste ids, weit weg von Overpass-Node-ids und den negativen ids der Klick-Marker
const CITY_ID_OFFSET = 1e13;
const GRID_ID_OFFSET = 2e13;

// Ersatz für den Overpass interpreter: feste Liste großer Städte plus Nominatim-Reverse
// auf einem Raster. Die Städte kommen sofort, Rasterergebnisse tröpfeln danach rein.
@Injectable({ providedIn: 'root' })
export class GridSettlementsService {
  private readonly locationService = inject(LocationService);

  nearbySettlements(bbox: BoundingBox, lang: Language): Observable<NearbySettlement[]> {
    const diagonalKm = bboxDiagonalKm(bbox);
    if (diagonalKm > MAX_CITIES_DIAGONAL_KM) {
      return of([]);
    }

    const cities = majorCitiesInBbox(bbox, lang);
    if (diagonalKm > MAX_GRID_DIAGONAL_KM) {
      return of(cities);
    }

    const zoom = diagonalKm <= TOWN_ZOOM_MAX_DIAGONAL_KM ? TOWN_ZOOM : CITY_ZOOM;
    const place = zoom === TOWN_ZOOM ? 'town' : 'city';

    // concatMap hält die Requests nacheinander, Pause nur nach echten Netzwerk-Requests.
    // Ein neuer Viewport kündigt das Abo (switchMap im rxResource), dann laufen keine alten Requests weiter.
    return from(gridPoints(bbox)).pipe(
      concatMap(([lat, lon]) => {
        const cached = this.locationService.isReverseGeocodeCached(lat, lon, zoom);
        // Punkt im Meer o.ä. liefert keinen Ort, wird einfach übersprungen
        const lookup$ = this.locationService.reverseGeocode(lat, lon, zoom).pipe(catchError(() => EMPTY));
        return cached ? lookup$ : concat(lookup$, timer(NOMINATIM_SPACING_MS).pipe(ignoreElements()));
      }),
      scan((settlements, location) => addGridResult(settlements, location, bbox, place), cities),
      startWith(cities),
    );
  }
}

// Nach Bevölkerung sortiert, damit das Decluttering in WeatherMap die größten zuerst behält
export function majorCitiesInBbox(bbox: BoundingBox, lang: Language): NearbySettlement[] {
  return MAJOR_CITIES.map((city, index) => ({ city, index }))
    .filter(({ city }) => isInBbox(bbox, city.lat, city.lon))
    .sort((a, b) => b.city.population - a.city.population)
    .map(({ city, index }) => ({
      id: CITY_ID_OFFSET + index,
      lat: city.lat,
      lon: city.lon,
      name: lang === 'de' ? (city.nameDe ?? city.name) : city.name,
      place: 'city',
      population: city.population,
    }));
}

// Zellmittelpunkte eines festen, weltweiten Rasters statt relativ zum Viewport. Kleines Pannen
// trifft so dieselben Punkte wieder und die LocationService-Caches greifen.
// Sortiert nach Abstand zur Mitte, höchstens MAX_GRID_POINTS.
export function gridPoints(bbox: BoundingBox): [number, number][] {
  const [minLat, maxLat, minLon] = bbox;
  const latSpan = maxLat - minLat;
  const lonSpan = lonSpanOf(bbox);
  if (latSpan <= 0 || lonSpan <= 0) {
    return [];
  }

  const latStep = powerOfTwoStep(latSpan / GRID_DIVISIONS);
  const lonStep = powerOfTwoStep(lonSpan / GRID_DIVISIONS);
  const centerLat = minLat + latSpan / 2;
  const centerLon = minLon + lonSpan / 2;

  const points: { lat: number; lon: number; distance: number }[] = [];
  for (let lat = (Math.floor(minLat / latStep) + 0.5) * latStep; lat < maxLat; lat += latStep) {
    if (lat <= minLat) continue;
    for (
      let lon = (Math.floor(minLon / lonStep) + 0.5) * lonStep;
      lon < minLon + lonSpan;
      lon += lonStep
    ) {
      if (lon <= minLon) continue;
      points.push({ lat, lon, distance: haversineKm(centerLat, centerLon, lat, lon) });
    }
  }

  return points
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_GRID_POINTS)
    .map(({ lat, lon }) => [lat, normalizeLon(lon)]);
}

function addGridResult(
  settlements: NearbySettlement[],
  location: Location,
  bbox: BoundingBox,
  place: string,
): NearbySettlement[] {
  const name = (location.name || location.displayName.split(',')[0] || '').trim();
  if (!name || !isInBbox(bbox, location.lat, location.lon)) {
    return settlements;
  }

  const normalized = name.toLocaleLowerCase();
  const isDuplicate = settlements.some(
    (s) =>
      s.name.toLocaleLowerCase() === normalized ||
      haversineKm(s.lat, s.lon, location.lat, location.lon) < DUPLICATE_DISTANCE_KM,
  );
  if (isDuplicate) {
    return settlements;
  }

  return [
    ...settlements,
    {
      id: gridSettlementId(location.lat, location.lon),
      lat: location.lat,
      lon: location.lon,
      name,
      place,
      location,
    },
  ];
}

// Aus den Koordinaten abgeleitet, damit derselbe Ort bei jedem Refresh dieselbe id behält
// (WeatherMap diffed Marker per id)
function gridSettlementId(lat: number, lon: number): number {
  return GRID_ID_OFFSET + Math.round((lat + 90) * 1e4) * 1e7 + Math.round((lon + 180) * 1e4);
}

function powerOfTwoStep(rawStep: number): number {
  return 2 ** Math.round(Math.log2(rawStep));
}

// Bei Viewports über die Datumsgrenze ist minLon > maxLon
function lonSpanOf([, , minLon, maxLon]: BoundingBox): number {
  return maxLon >= minLon ? maxLon - minLon : maxLon - minLon + 360;
}

function isInBbox(bbox: BoundingBox, lat: number, lon: number): boolean {
  const [minLat, maxLat, minLon, maxLon] = bbox;
  if (lat < minLat || lat > maxLat) {
    return false;
  }
  return maxLon >= minLon ? lon >= minLon && lon <= maxLon : lon >= minLon || lon <= maxLon;
}

function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

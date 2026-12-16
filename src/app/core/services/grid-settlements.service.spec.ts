import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { NearbySettlement, BoundingBox } from '../models/overpass.models';
import {
  GridSettlementsService,
  MAX_GRID_POINTS,
  gridPoints,
  majorCitiesInBbox,
} from './grid-settlements.service';
import { LocationService } from './location.service';

// Wiesbaden/Mainz (~50 km diagonal)
const SMALL_BBOX: BoundingBox = [49.9, 50.2, 7.9, 8.4];
// West/Central Deutschland (~440 km diagonal), nur Städteliste
const MEDIUM_BBOX: BoundingBox = [48.0, 51.0, 6.0, 10.0];
// Welt, gar nichts
const HUGE_BBOX: BoundingBox = [-60, 70, -170, 170];
// Über die Datumsgrenze (Fidschi)
const ANTIMERIDIAN_BBOX: BoundingBox = [-19, -17, 177, -179];

const isNominatimReverse = (url: string) => url.includes('nominatim.openstreetmap.org/reverse');

describe('GridSettlementsService', () => {
  let service: GridSettlementsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GridSettlementsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('majorCitiesInBbox', () => {
    it('should return cities inside the bbox sorted by population', () => {
      const names = majorCitiesInBbox(SMALL_BBOX, 'en').map((c) => c.name);
      expect(names).toEqual(['Wiesbaden', 'Mainz']);
    });

    it('should use German names when the language is German', () => {
      const names = majorCitiesInBbox([50.8, 51.1, 6.8, 7.1], 'de').map((c) => c.name);
      expect(names).toContain('Köln');
    });

    it('should handle a bbox across the antimeridian', () => {
      const names = majorCitiesInBbox(ANTIMERIDIAN_BBOX, 'en').map((c) => c.name);
      expect(names).toEqual(['Suva']);
    });
  });

  describe('gridPoints', () => {
    it('should return at most MAX_GRID_POINTS points inside the bbox', () => {
      const points = gridPoints(SMALL_BBOX);
      expect(points.length).toBeGreaterThan(0);
      expect(points.length).toBeLessThanOrEqual(MAX_GRID_POINTS);
      for (const [lat, lon] of points) {
        expect(lat).toBeGreaterThan(SMALL_BBOX[0]);
        expect(lat).toBeLessThan(SMALL_BBOX[1]);
        expect(lon).toBeGreaterThan(SMALL_BBOX[2]);
        expect(lon).toBeLessThan(SMALL_BBOX[3]);
      }
    });

    it('should snap to a fixed lattice so a small pan reuses points', () => {
      const shifted: BoundingBox = [49.91, 50.21, 7.91, 8.41];
      const original = new Set(gridPoints(SMALL_BBOX).map((p) => p.join(',')));
      const overlap = gridPoints(shifted).filter((p) => original.has(p.join(',')));
      expect(overlap.length).toBeGreaterThan(0);
    });

    it('should return normalized longitudes across the antimeridian', () => {
      for (const [, lon] of gridPoints(ANTIMERIDIAN_BBOX)) {
        expect(lon).toBeGreaterThanOrEqual(-180);
        expect(lon).toBeLessThanOrEqual(180);
      }
    });
  });

  describe('nearbySettlements', () => {
    it('should return nothing for a world-scale bbox', () => {
      let result: NearbySettlement[] | undefined;
      service.nearbySettlements(HUGE_BBOX, 'en').subscribe((r) => (result = r));
      expect(result).toEqual([]);
    });

    it('should only return major cities for a large bbox without any request', () => {
      let result: NearbySettlement[] | undefined;
      service.nearbySettlements(MEDIUM_BBOX, 'en').subscribe((r) => (result = r));
      expect(result?.map((c) => c.name)).toContain('Frankfurt');
      httpMock.expectNone((req) => isNominatimReverse(req.url));
    });

    it('should emit major cities first, then add grid results', () => {
      const emissions: NearbySettlement[][] = [];
      const sub = service.nearbySettlements(SMALL_BBOX, 'en').subscribe((r) => emissions.push(r));

      expect(emissions[0].map((s) => s.name)).toEqual(['Wiesbaden', 'Mainz']);

      const [first] = gridPoints(SMALL_BBOX);
      const req = httpMock.expectOne((r) => isNominatimReverse(r.url));
      expect(Number(req.request.params.get('lat'))).toBeCloseTo(first[0]);
      req.flush({
        place_id: 1,
        osm_type: 'node',
        osm_id: 1,
        lat: '50.0',
        lon: '8.1',
        name: 'Hochheim',
        display_name: 'Hochheim, Hessen, Deutschland',
        boundingbox: ['49.9', '50.1', '8.0', '8.2'],
      });

      const latest = emissions[emissions.length - 1];
      expect(latest.map((s) => s.name)).toEqual(['Wiesbaden', 'Mainz', 'Hochheim']);
      // Aufgelöster Ort wird mitgegeben, damit ein Klick auf den Pin keinen neuen Request braucht
      expect(latest[2].location?.displayName).toBe('Hochheim, Hessen, Deutschland');
      // Unter den Koordinaten des Ergebnisses gecacht, nicht nur unter dem Rasterpunkt
      expect(TestBed.inject(LocationService).isReverseGeocodeCached(50.0, 8.1)).toBe(true);
      sub.unsubscribe();
    });

    it('should skip grid results that duplicate an existing place', () => {
      const emissions: NearbySettlement[][] = [];
      const sub = service.nearbySettlements(SMALL_BBOX, 'en').subscribe((r) => emissions.push(r));

      httpMock.expectOne((r) => isNominatimReverse(r.url)).flush({
        place_id: 2,
        osm_type: 'relation',
        osm_id: 2,
        lat: '49.999',
        lon: '8.27',
        name: 'Mainz-Altstadt',
        display_name: 'Mainz-Altstadt, Mainz, Rheinland-Pfalz, Deutschland',
        boundingbox: ['49.9', '50.1', '8.2', '8.3'],
      });

      expect(emissions[emissions.length - 1].length).toBe(2);
      sub.unsubscribe();
    });
  });
});

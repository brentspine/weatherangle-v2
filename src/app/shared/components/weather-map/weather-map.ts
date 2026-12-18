import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  computed,
  createComponent,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import * as L from 'leaflet';
import {
  EMPTY,
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  switchMap,
  takeUntil,
  timer,
} from 'rxjs';
import { Location } from '../../../core/models/location.models';
import { LocationService } from '../../../core/services/location.service';
import { CurrentLocationService } from '../../../core/services/current-location.service';
import { BoundingBox, NearbySettlement } from '../../../core/models/overpass.models';
import { bboxDiagonalKm, viewportCacheKey } from '../../../core/services/overpass.service';
import { NearbySettlementsService } from '../../../core/services/nearby-settlements.service';
import { SettingsService } from '../../../core/services/settings.service';
import { I18nService } from '../../../core/services/i18n.service';
import { haversineKm } from '../../utils/geo.util';
import { NearbySettlementMarker } from '../nearby-settlement-marker/nearby-settlement-marker';

// Default Marker-Assets liegen unter public/leaflet/ (siehe angular.json), Leaflet findet sie sonst nicht
L.Icon.Default.imagePath = '';
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/leaflet/marker-icon-2x.png',
  iconUrl: '/leaflet/marker-icon.png',
  shadowUrl: '/leaflet/marker-shadow.png',
});

const NEARBY_FETCH_DEBOUNCE_MS = 700;
const DISPLAY_MAX = 8;
const ACTIVE_MARKER_Z_INDEX_OFFSET = 1000;
// Mindestabstand zwischen Markern, skaliert mit der bbox-Größe
const MIN_SEPARATION_FRACTION = 0.15;
const MIN_SEPARATION_KM_MIN = 3;
const MIN_SEPARATION_KM_MAX = 50;
// Wartezeit nach einem Klick, damit ein Doppelklick (Zoom) keinen Lookup auslöst
const MAP_CLICK_DELAY_MS = 250;
// Nominatim zoom 12 = Stadt/Ortsteil-Ebene, passend zu den Overpass-Siedlungen
const MAP_CLICK_REVERSE_ZOOM = 12;
// Ältere per Klick angelegte Marker werden entfernt, damit die Karte nicht zuläuft
const CLICKED_MARKERS_MAX = 5;

interface SettlementMarkerEntry {
  marker: L.Marker;
  componentRef: ComponentRef<NearbySettlementMarker>;
  settlementId: number;
}

@Component({
  selector: 'app-weather-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './weather-map.html',
  styleUrl: './weather-map.scss',
})
export class WeatherMap {
  readonly lat = input.required<number>();
  readonly lon = input.required<number>();
  readonly zoom = input(11);
  readonly markerLabel = input('');
  // Wenn gesetzt, wird darauf gezoomt statt lat/lon/zoom zu benutzen
  readonly boundingBox = input<[number, number, number, number] | undefined>(undefined);

  readonly nearbySettlementSelected = output<NearbySettlement>();

  private readonly mapContainer = viewChild.required<ElementRef<HTMLElement>>('mapContainer');
  private readonly locateButton = viewChild.required<ElementRef<HTMLElement>>('locateButton');

  private readonly nearbySettlementsService = inject(NearbySettlementsService);
  private readonly settingsService = inject(SettingsService);
  protected readonly i18n = inject(I18nService);
  protected readonly currentLocation = inject(CurrentLocationService);
  private readonly locationService = inject(LocationService);
  private readonly appRef = inject(ApplicationRef);
  private readonly envInjector = inject(EnvironmentInjector);

  // Nominatim lat/lon ist nicht immer die Mitte der boundingBox
  private readonly markerPosition = computed<[number, number]>(() => {
    const boundingBox = this.boundingBox();
    if (boundingBox) {
      const [minLat, maxLat, minLon, maxLon] = boundingBox;
      return [(minLat + maxLat) / 2, (minLon + maxLon) / 2];
    }
    return [this.lat(), this.lon()];
  });

  private readonly viewportChanges = new Subject<BoundingBox>();
  private readonly bboxSignal = signal<BoundingBox | undefined>(undefined);

  private readonly nearbyResource = rxResource({
    // Quelle und Sprache als Params, damit ein Wechsel in den Einstellungen neu lädt
    params: () => {
      const bbox = this.bboxSignal();
      return bbox
        ? { bbox, source: this.settingsService.nearbySource(), lang: this.i18n.lang() }
        : undefined;
    },
    stream: ({ params }) => this.nearbySettlementsService.nearbySettlements(params),
  });

  // rxResource().value() wird bei Params-Änderung sofort undefined, das würde die Marker
  // kurz verschwinden lassen. Deshalb nur bei 'resolved' übernehmen. Im Grid-Modus kommen
  // mehrere Werte nacheinander, jeder davon ersetzt die Liste.
  private readonly resolvedCandidates = signal<NearbySettlement[]>([]);

  // Per Klick auf die Karte nachgeschlagene Orte, unabhängig vom Overpass-Ergebnis
  private readonly clickedSettlements = signal<NearbySettlement[]>([]);
  private nextClickedSettlementId = -1;

  // Greedy: behält einen Kandidaten nur, wenn er weit genug von allen bereits behaltenen
  // Punkten entfernt ist (Primary-Marker zählt als erster behaltener Punkt)
  private readonly nearbySettlements = computed<NearbySettlement[]>(() => {
    const candidates = this.resolvedCandidates();
    const bbox = this.bboxSignal();
    if (candidates.length === 0 || !bbox) {
      return [];
    }

    const minSeparationKm = Math.min(
      MIN_SEPARATION_KM_MAX,
      Math.max(MIN_SEPARATION_KM_MIN, bboxDiagonalKm(bbox) * MIN_SEPARATION_FRACTION),
    );

    const [primaryLat, primaryLon] = this.markerPosition();
    const kept: NearbySettlement[] = [];
    const keptPoints: [number, number][] = [[primaryLat, primaryLon]];
    // Angeklickte Orte nicht doppelt anzeigen
    const clickedNames = new Set(this.clickedSettlements().map((s) => normalizeName(s.name)));

    for (const candidate of candidates) {
      if (kept.length >= DISPLAY_MAX) {
        break;
      }
      if (clickedNames.has(normalizeName(candidate.name))) {
        continue;
      }
      const tooClose = keptPoints.some(
        ([lat, lon]) => haversineKm(lat, lon, candidate.lat, candidate.lon) < minSeparationKm,
      );
      if (!tooClose) {
        kept.push(candidate);
        keptPoints.push([candidate.lat, candidate.lon]);
      }
    }

    return kept;
  });

  private map: L.Map | undefined;
  private marker: L.Marker | undefined;
  private nearbyLayerGroup: L.LayerGroup | undefined;
  private nearbyMarkers: SettlementMarkerEntry[] = [];
  private clickedMarkers: SettlementMarkerEntry[] = [];
  private readonly mapClicks = new Subject<L.LatLng>();
  private readonly mapDoubleClicks = new Subject<void>();
  // Per id statt Marker-Instanz, da Marker bei jedem Refresh neu erzeugt werden
  private lastClickedSettlementId: number | undefined;

  constructor() {
    afterNextRender(() => {
      const map = L.map(this.mapContainer().nativeElement);
      this.applyView(map);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      // Der Button wird von Angular gerendert (Bindings bleiben aktiv) und nur in die
      // Leaflet-Ecke umgehängt, damit er wie die Attribution zur Karte gehört
      const locateButton = this.locateButton().nativeElement;
      L.DomEvent.disableClickPropagation(locateButton);
      const locateControl = new L.Control({ position: 'bottomleft' });
      locateControl.onAdd = () => locateButton;
      locateControl.addTo(map);

      const marker = L.marker(this.markerPosition()).addTo(map);
      if (this.markerLabel()) {
        marker.bindPopup(this.markerLabel());
      }

      this.map = map;
      this.marker = marker;
      this.nearbyLayerGroup = L.layerGroup().addTo(map);

      // Erster Fetch sofort, ohne auf das Debounce unten zu warten
      this.bboxSignal.set(toBoundingBox(map));
      map.on('moveend', () => this.viewportChanges.next(toBoundingBox(map)));
      map.on('click', (event: L.LeafletMouseEvent) => this.mapClicks.next(event.latlng));
      map.on('dblclick', () => this.mapDoubleClicks.next());
    });

    // switchMap: ein neuer Klick verwirft einen noch laufenden Lookup
    this.mapClicks
      .pipe(
        switchMap((latlng) =>
          timer(MAP_CLICK_DELAY_MS).pipe(
            takeUntil(this.mapDoubleClicks),
            switchMap(() =>
              this.locationService
                .reverseGeocode(latlng.lat, normalizeLon(latlng.lng), MAP_CLICK_REVERSE_ZOOM)
                // Klick ins Meer o.ä. liefert keinen Ort, dann passiert einfach nichts
                .pipe(catchError(() => EMPTY)),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((location) => this.showClickedLocation(location));

    this.viewportChanges
      .pipe(
        debounceTime(NEARBY_FETCH_DEBOUNCE_MS),
        distinctUntilChanged((a, b) => viewportCacheKey(a) === viewportCacheKey(b)),
        takeUntilDestroyed(),
      )
      .subscribe((bbox) => this.bboxSignal.set(bbox));

    effect(() => {
      const markerPosition = this.markerPosition();
      const label = this.markerLabel();
      this.zoom();

      if (!this.map || !this.marker) {
        return;
      }

      this.applyView(this.map);
      this.marker.setLatLng(markerPosition);
      if (label) {
        this.marker.bindPopup(label);
      }
    });

    effect(() => {
      if (this.nearbyResource.status() === 'resolved') {
        this.resolvedCandidates.set(this.nearbyResource.value() ?? []);
      }
    });

    // Diff per settlement id statt alle Marker neu zu bauen, sonst würde jeder Marker sein
    // eigenes weather-rxResource neu laden, auch wenn sich an ihm gar nichts geändert hat
    effect(() => {
      const settlements = this.nearbySettlements();
      const layerGroup = this.nearbyLayerGroup;
      if (!layerGroup) {
        return;
      }

      const settlementIds = new Set(settlements.map((s) => s.id));
      const [stale, kept] = partition(this.nearbyMarkers, (entry) => !settlementIds.has(entry.settlementId));
      for (const entry of stale) {
        layerGroup.removeLayer(entry.marker);
        this.destroyMarkerComponent(entry);
      }
      this.nearbyMarkers = kept;

      const existingById = new Map(this.nearbyMarkers.map((entry) => [entry.settlementId, entry]));

      for (const settlement of settlements) {
        const existing = existingById.get(settlement.id);
        if (existing) {
          existing.componentRef.setInput('settlement', settlement);
          existing.marker.setLatLng([settlement.lat, settlement.lon]);
          continue;
        }

        this.nearbyMarkers.push(this.createSettlementMarker(settlement, layerGroup, false));
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.map?.remove();
      this.destroyNearbyMarkers();
      this.clickedMarkers.forEach((entry) => this.destroyMarkerComponent(entry));
      this.clickedMarkers = [];
    });
  }

  private applyView(map: L.Map): void {
    const boundingBox = this.boundingBox();
    if (boundingBox) {
      const [minLat, maxLat, minLon, maxLon] = boundingBox;
      map.fitBounds([
        [minLat, minLon],
        [maxLat, maxLon],
      ]);
    } else {
      map.setView([this.lat(), this.lon()], this.zoom());
    }
  }

  // Gibt es schon einen Marker mit dem Namen, wird dieser aufgeklappt statt einen neuen anzulegen
  private showClickedLocation(location: Location): void {
    const layerGroup = this.nearbyLayerGroup;
    const name = location.name || location.displayName.split(',')[0]?.trim();
    if (!layerGroup || !name) {
      return;
    }
    const normalized = normalizeName(name);

    if (this.marker && normalizeName(this.markerLabel()) === normalized) {
      this.marker.openPopup();
      return;
    }

    const existing = [...this.nearbyMarkers, ...this.clickedMarkers].find(
      (entry) => normalizeName(entry.componentRef.instance.settlement().name) === normalized,
    );
    if (existing) {
      existing.componentRef.instance.expand();
      return;
    }

    // Negative ids, damit sie nie mit Overpass-Node-ids kollidieren
    const id = this.nextClickedSettlementId;
    this.nextClickedSettlementId -= 1;
    const settlement: NearbySettlement = {
      id,
      lat: location.lat,
      lon: location.lon,
      name,
      place: 'clicked',
    };

    if (this.clickedMarkers.length >= CLICKED_MARKERS_MAX) {
      const [oldest] = this.clickedMarkers.splice(0, 1);
      layerGroup.removeLayer(oldest.marker);
      this.destroyMarkerComponent(oldest);
    }

    const entry = this.createSettlementMarker(settlement, layerGroup, true);
    this.clickedMarkers.push(entry);
    this.activateMarker(settlement.id);
    // Blendet gleichnamige Overpass-Marker aus (siehe nearbySettlements)
    this.clickedSettlements.set(
      this.clickedMarkers.map((e) => e.componentRef.instance.settlement()),
    );
  }

  private createSettlementMarker(
    settlement: NearbySettlement,
    layerGroup: L.LayerGroup,
    expanded: boolean,
  ): SettlementMarkerEntry {
    const componentRef = createComponent(NearbySettlementMarker, {
      environmentInjector: this.envInjector,
    });
    componentRef.setInput('settlement', settlement);
    componentRef.setInput('initiallyExpanded', expanded);
    this.appRef.attachView(componentRef.hostView);
    componentRef.changeDetectorRef.detectChanges();
    // Klicks auf den Marker sollen keinen Karten-Klick (Orts-Lookup) auslösen
    L.DomEvent.disableClickPropagation(componentRef.location.nativeElement);
    componentRef.instance.detailsRequested.subscribe(() =>
      this.nearbySettlementSelected.emit(settlement),
    );
    componentRef.instance.activated.subscribe(() => this.activateMarker(settlement.id));

    const marker = L.marker([settlement.lat, settlement.lon], {
      icon: L.divIcon({
        className: 'nearby-settlement-icon',
        html: componentRef.location.nativeElement,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
      zIndexOffset: settlement.id === this.lastClickedSettlementId ? ACTIVE_MARKER_Z_INDEX_OFFSET : 0,
    });
    marker.addTo(layerGroup);
    return { marker, componentRef, settlementId: settlement.id };
  }

  private activateMarker(settlementId: number): void {
    this.lastClickedSettlementId = settlementId;
    for (const { marker, settlementId: id } of [...this.nearbyMarkers, ...this.clickedMarkers]) {
      marker.setZIndexOffset(id === settlementId ? ACTIVE_MARKER_Z_INDEX_OFFSET : 0);
    }
  }

  private destroyNearbyMarkers(): void {
    this.nearbyMarkers.forEach((entry) => this.destroyMarkerComponent(entry));
    this.nearbyMarkers = [];
  }

  private destroyMarkerComponent({ componentRef }: SettlementMarkerEntry): void {
    this.appRef.detachView(componentRef.hostView);
    componentRef.destroy();
  }
}

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase();
}

// Leaflet lässt bounds über -180/180 hinauslaufen, Overpass akzeptiert das nicht
function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function toBoundingBox(map: L.Map): BoundingBox {
  const bounds = map.getBounds();
  return [
    bounds.getSouth(),
    bounds.getNorth(),
    normalizeLon(bounds.getWest()),
    normalizeLon(bounds.getEast()),
  ];
}

function partition<T>(items: T[], predicate: (item: T) => boolean): [T[], T[]] {
  const matches: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    (predicate(item) ? matches : rest).push(item);
  }
  return [matches, rest];
}

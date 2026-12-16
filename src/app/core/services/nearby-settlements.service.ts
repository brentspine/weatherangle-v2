import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BoundingBox, NearbySettlement } from '../models/overpass.models';
import { GridSettlementsService } from './grid-settlements.service';
import { Language } from './i18n.service';
import { OverpassService } from './overpass.service';
import { NearbySource } from './settings.service';

export interface NearbySettlementsQuery {
  bbox: BoundingBox;
  source: NearbySource;
  lang: Language;
}

// Wählt je nach Einstellung die Quelle für Orte in der Nähe, WeatherMap kennt nur diesen Service
@Injectable({ providedIn: 'root' })
export class NearbySettlementsService {
  private readonly overpassService = inject(OverpassService);
  private readonly gridSettlementsService = inject(GridSettlementsService);

  nearbySettlements({ bbox, source, lang }: NearbySettlementsQuery): Observable<NearbySettlement[]> {
    return source === 'overpass'
      ? this.overpassService.nearbySettlements(bbox)
      : this.gridSettlementsService.nearbySettlements(bbox, lang);
  }
}

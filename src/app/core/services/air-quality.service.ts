import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { cachedRequest } from '../../shared/utils/cached-request';
import { TtlCache } from '../../shared/utils/ttl-cache';
import { AirQualityResponse } from '../models/air-quality.models';

// Kurz zwischenspeichern, damit die Rückkehr zu einem Ort (z.B. per Logo) sofort rendert
const CACHE_TTL_MS = 5 * 60 * 1000;

@Injectable({
  providedIn: 'root',
})
export class AirQualityService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/weather`;
  private readonly cache = new TtlCache<string, Observable<AirQualityResponse>>(CACHE_TTL_MS);

  getAirQuality(latitude: number, longitude: number): Observable<AirQualityResponse> {
    const params = new HttpParams()
      .set('lat', latitude.toString())
      .set('lon', longitude.toString());
    return cachedRequest(this.cache, params.toString(), () =>
      this.http.get<AirQualityResponse>(`${this.baseUrl}/air-quality`, { params }),
    );
  }
}

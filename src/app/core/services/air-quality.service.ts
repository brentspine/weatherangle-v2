import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AirQualityResponse } from '../models/air-quality.models';

@Injectable({
  providedIn: 'root',
})
export class AirQualityService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/weather`;

  getAirQuality(latitude: number, longitude: number): Observable<AirQualityResponse> {
    const params = new HttpParams()
      .set('lat', latitude.toString())
      .set('lon', longitude.toString());
    return this.http.get<AirQualityResponse>(`${this.baseUrl}/air-quality`, { params });
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WarningResponse } from '../models/warning.models';

@Injectable({
  providedIn: 'root',
})
export class WarningService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/weather`;

  getWarnings(latitude: number, longitude: number): Observable<WarningResponse> {
    const params = new HttpParams()
      .set('lat', latitude.toString())
      .set('lon', longitude.toString());
    return this.http.get<WarningResponse>(`${this.baseUrl}/warnings`, { params });
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PollenType } from '../models/air-quality.models';
import { Place, PollenSync } from '../models/auth.models';

@Injectable({
  providedIn: 'root',
})
export class UserApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/user`;

  setStartLocation(place: Place): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/start-location`, place);
  }

  clearStartLocation(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/start-location/clear`, {});
  }

  addFavourite(place: Place): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/favourites`, place);
  }

  removeFavourite(place: Place): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/favourites/remove`, place);
  }

  // consent muss beim ersten Speichern true sein, sonst antwortet das Backend mit 409
  savePollenAlerts(types: PollenType[], consent: boolean): Observable<PollenSync> {
    return this.http.put<PollenSync>(`${this.baseUrl}/pollen-alerts`, { types, consent });
  }

  // Widerruf: das Backend löscht Pollenarten und Einwilligung
  disablePollenSync(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/pollen-alerts`);
  }
}

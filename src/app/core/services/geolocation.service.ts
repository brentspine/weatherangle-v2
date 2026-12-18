import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, defer, of, switchMap } from 'rxjs';

export interface Coordinates {
  lat: number;
  lon: number;
}

export type GeolocationPermission = 'granted' | 'prompt' | 'denied' | 'unavailable';

// Stadtgenauigkeit reicht, dafür antwortet der Browser schneller und ohne GPS
const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  maximumAge: 10 * 60 * 1000,
  timeout: 8000,
};

// Kapselt navigator.geolocation und die Permissions API, damit keine Komponente direkt auf
// navigator zugreift. Fehler werden nie geworfen: kein Standort bedeutet einfach null.
@Injectable({
  providedIn: 'root',
})
export class GeolocationService {
  private readonly navigator = inject(DOCUMENT).defaultView?.navigator;
  private readonly geolocation = this.navigator?.geolocation;

  private readonly permissionState = signal<GeolocationPermission>(
    this.geolocation ? 'prompt' : 'unavailable',
  );
  readonly permission = this.permissionState.asReadonly();
  // Bei 'denied' fragt der Browser ohnehin nicht mehr, also bieten wir es gar nicht erst an
  readonly available = computed(() => {
    const permission = this.permission();
    return permission === 'granted' || permission === 'prompt';
  });

  constructor() {
    this.watchPermission();
  }

  // Fragt bei Bedarf nach der Berechtigung; nur aus einer Nutzeraktion heraus aufrufen
  locate(): Observable<Coordinates | null> {
    const geolocation = this.geolocation;
    if (!geolocation) return of(null);

    return new Observable<Coordinates | null>((subscriber) => {
      geolocation.getCurrentPosition(
        (position) => {
          this.permissionState.set('granted');
          subscriber.next({ lat: position.coords.latitude, lon: position.coords.longitude });
          subscriber.complete();
        },
        (error) => {
          if (error.code === error.PERMISSION_DENIED) this.permissionState.set('denied');
          subscriber.next(null);
          subscriber.complete();
        },
        POSITION_OPTIONS,
      );
    });
  }

  // Ortet nur, wenn die Berechtigung schon erteilt ist, und zeigt nie einen Prompt
  locateIfGranted(): Observable<Coordinates | null> {
    return this.queryPermission().pipe(
      switchMap((status) => (status?.state === 'granted' ? this.locate() : of(null))),
    );
  }

  // null, wenn es die Permissions API nicht gibt (ältere Browser) oder die Abfrage scheitert
  private queryPermission(): Observable<PermissionStatus | null> {
    const permissions = this.navigator?.permissions;
    if (!this.geolocation || !permissions) return of(null);
    return defer(() => permissions.query({ name: 'geolocation' })).pipe(catchError(() => of(null)));
  }

  private watchPermission(): void {
    // Ohne Permissions API bleibt es bei 'prompt'
    this.queryPermission().subscribe((status) => {
      if (!status) return;
      // Hat locate() inzwischen schon ein Ergebnis geliefert, ist das aktueller als diese Abfrage
      if (this.permissionState() === 'prompt') this.permissionState.set(status.state);
      // Nutzer kann die Berechtigung jederzeit in den Browser-Einstellungen ändern
      status.onchange = () => this.permissionState.set(status.state);
    });
  }
}

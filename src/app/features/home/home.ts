import { ChangeDetectionStrategy, Component, inject, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, of, switchMap } from 'rxjs';
import { Location } from '../../core/models/location.models';
import { AuthService } from '../../core/services/auth.service';
import { BackgroundService } from '../../core/services/background-service';
import { Coordinates, GeolocationService } from '../../core/services/geolocation.service';
import { I18nService } from '../../core/services/i18n.service';
import { LastPlaceService } from '../../core/services/last-place.service';
import { LocationService } from '../../core/services/location.service';
import { Header } from '../../shared/components/header/header';
import { LoadingSpinner } from '../../shared/components/loading-spinner/loading-spinner';
import { WeatherPage } from '../../shared/components/weather-page/weather-page';

// Fallback, wenn weder startLocation noch eine bereits erlaubte Browser-Ortung vorhanden ist
const DEFAULT_LOCATION: Location = { lat: 52.52, lon: 13.41, displayName: 'Berlin, Germany' };

@Component({
  selector: 'app-home',
  imports: [Header, WeatherPage, LoadingSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private readonly authService = inject(AuthService);
  private readonly locationService = inject(LocationService);
  private readonly geolocationService = inject(GeolocationService);
  private readonly i18n = inject(I18nService);

  // Nur einmal beim Betreten der Seite auflösen, nicht bei jeder Änderung von currentUser
  // (sonst würde z.B. ein Favorit-Toggle die Seite neu laden und den Stern wieder deaktivieren)
  private readonly startLocationResource = rxResource({
    params: () => ({}),
    stream: () => {
      const startLocation = untracked(() => this.authService.currentUser()?.startLocation ?? null);
      if (startLocation) return this.resolveCoordinates(startLocation);
      // Ohne startLocation nur orten, wenn schon erlaubt; gefragt wird erst per Klick (Suche, Karte)
      return this.geolocationService
        .locateIfGranted()
        .pipe(
          switchMap((coords) =>
            coords ? this.resolveCoordinates(coords, true) : of(DEFAULT_LOCATION),
          ),
        );
    },
  });

  protected readonly location = this.startLocationResource.value;

  constructor() {
    inject(BackgroundService).resetToDefault();
    // Home ist selbst eine Wetterseite und löst die zuletzt besuchte Ortsseite ab
    inject(LastPlaceService).clear();
  }

  // Genaue Koordinaten behalten, Nominatim liefert nur den Namen dazu
  private resolveCoordinates(coords: Coordinates, isCurrentPosition = false): Observable<Location> {
    return this.locationService.reverseGeocode(coords.lat, coords.lon).pipe(
      map((location) => ({ ...location, lat: coords.lat, lon: coords.lon })),
      // Eine echte Position ist auch ohne Namen besser als der Berlin-Fallback
      catchError((err) => {
        if (!isCurrentPosition) throw err;
        return of({ ...coords, displayName: this.i18n.t('location.current') });
      }),
    );
  }
}

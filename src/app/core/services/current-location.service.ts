import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toasts, ToastSeverity } from 'brents-toasts';
import { finalize } from 'rxjs';
import { GeolocationService } from './geolocation.service';
import { I18nService } from './i18n.service';

// 4 Nachkommastellen sind rund 11 m, genauer liefert der Browser bei niedriger Genauigkeit ohnehin nicht
const COORD_DECIMALS = 4;

// Gemeinsamer Ablauf für alle "Mein Standort"-Einstiege (Suche im Header, Pin auf der Karte)
@Injectable({
  providedIn: 'root',
})
export class CurrentLocationService {
  private readonly geolocation = inject(GeolocationService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  private readonly locatingState = signal(false);
  readonly locating = this.locatingState.asReadonly();
  // Berechtigung nicht verweigert: für Einstiege, die nur bei Erfolgsaussicht angeboten werden
  readonly available = this.geolocation.available;
  // API vorhanden, unabhängig von der Berechtigung: für Einstiege, die immer sichtbar bleiben
  readonly supported = computed(() => this.geolocation.permission() !== 'unavailable');

  goToCurrentLocation(): void {
    if (this.locatingState()) return;
    this.locatingState.set(true);

    this.geolocation
      .locate()
      .pipe(finalize(() => this.locatingState.set(false)))
      .subscribe((coords) => {
        if (!coords) {
          const key =
            this.geolocation.permission() === 'denied' ? 'location.blocked' : 'location.failed';
          toasts.showToast(this.i18n.t(key), { severity: ToastSeverity.WARNING });
          return;
        }
        const lat = coords.lat.toFixed(COORD_DECIMALS);
        const lon = coords.lon.toFixed(COORD_DECIMALS);
        this.router.navigate(['/places', `@${lat},${lon}`]);
      });
  }
}

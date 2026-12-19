import { DestroyRef, Injectable, computed, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, concatMap } from 'rxjs';
import { PollenType } from '../models/air-quality.models';
import { AuthService } from './auth.service';
import { SettingsService } from './settings.service';
import { UserService } from './user.service';

/**
 * Wird erst von WeatherPage und den Einstellungen angelegt (nicht im Initial-Bundle), der
 * effect übernimmt dann sofort den aktuellen Stand.
 *
 * Pollenarten sind Gesundheitsdaten. Sie liegen immer lokal (SettingsService), aufs Konto
 * kommen sie nur, wenn der Nutzer der Synchronisierung ausdrücklich zustimmt.
 *
 * - Mit aktiver Synchronisierung gewinnt nach Login die Serverkopie, damit Geräte gleich sind
 * - Jede Änderung geht dann zusätzlich an den Server, der Reihe nach (concatMap)
 * - Abmelden lässt die lokale Kopie stehen, Ausschalten löscht nur die Serverkopie
 */
@Injectable({ providedIn: 'root' })
export class PollenSyncService {
  private readonly authService = inject(AuthService);
  private readonly settingsService = inject(SettingsService);
  private readonly userService = inject(UserService);

  private readonly pendingUpdates = new Subject<PollenType[]>();

  readonly types = this.settingsService.pollenTypes;
  readonly syncEnabled = computed(() => !!this.authService.currentUser()?.pollenSync);

  constructor() {
    // Nur bei neuem Login oder neuer Einwilligung übernehmen, nicht nach jeder eigenen
    // Speicherung, sonst könnte eine ältere Antwort eine neuere lokale Auswahl überschreiben
    let appliedKey: string | null = null;
    effect(() => {
      const user = this.authService.currentUser();
      const sync = user?.pollenSync;
      const key = user && sync ? `${user.id}|${sync.consentAt}` : null;
      if (sync && key !== appliedKey) {
        untracked(() => this.settingsService.setPollenTypes(sync.types));
      }
      appliedKey = key;
    });

    this.pendingUpdates
      .pipe(
        concatMap((types) =>
          this.userService.updatePollenAlerts(types).pipe(catchError(() => EMPTY)),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe();
  }

  setTypes(types: readonly PollenType[]): void {
    this.settingsService.setPollenTypes(types);
    if (this.syncEnabled()) {
      this.pendingUpdates.next([...this.settingsService.pollenTypes()]);
    }
  }

  toggleType(type: PollenType): void {
    const current = this.types();
    this.setTypes(current.includes(type) ? current.filter((t) => t !== type) : [...current, type]);
  }

  // Nur aufrufen, nachdem der Nutzer dem Einwilligungstext zugestimmt hat
  enableSync() {
    return this.userService.enablePollenSync([...this.types()]);
  }

  disableSync() {
    return this.userService.disablePollenSync();
  }
}

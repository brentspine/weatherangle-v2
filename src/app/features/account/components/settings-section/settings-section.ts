import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toasts, ToastSeverity } from 'brents-toasts';
import { finalize } from 'rxjs';
import { POLLEN_TYPES, PollenType } from '../../../../core/models/air-quality.models';
import { AuthService } from '../../../../core/services/auth.service';
import { PollenSyncService } from '../../../../core/services/pollen-sync.service';
import { POLLEN_NAME_KEY } from '../../../../shared/utils/pollen/pollen-names';
import { I18nService, TranslationKey } from '../../../../core/services/i18n.service';
import { NearbySource, SettingsService } from '../../../../core/services/settings.service';
import { UnitSystem } from '../../../../shared/utils/units.util';
import { SettingRow } from '../setting-row/setting-row';

// Eine Option eines Segment-Schalters, mit dem Text, der unter dem Schalter die Auswahl erklärt
interface SegmentOption<T> {
  value: T;
  label: TranslationKey;
  note: TranslationKey;
}

function selected<T>(options: readonly SegmentOption<T>[], value: T): SegmentOption<T> {
  return options.find((option) => option.value === value) ?? options[0];
}

// Alle Einstellungen, für Gäste und angemeldete Nutzer gleich. Neue Einstellung = neuer <app-setting-row> Block
@Component({
  selector: 'app-settings-section',
  imports: [SettingRow, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-section.html',
  styleUrl: './settings-section.scss',
})
export class SettingsSection {
  private readonly settingsService = inject(SettingsService);
  private readonly pollenSync = inject(PollenSyncService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly i18n = inject(I18nService);

  protected readonly nearbySource = this.settingsService.nearbySource;
  protected readonly nearbySourceOptions: readonly SegmentOption<NearbySource>[] = [
    {
      value: 'grid',
      label: 'account.settings.nearbySourceGrid',
      note: 'account.settings.nearbySourceGridNote',
    },
    {
      value: 'overpass',
      label: 'account.settings.nearbySourceOverpass',
      note: 'account.settings.nearbySourceOverpassNote',
    },
  ];
  protected readonly selectedNearbySource = computed(() =>
    selected(this.nearbySourceOptions, this.nearbySource()),
  );

  protected readonly unitSystem = this.settingsService.unitSystem;
  protected readonly unitSystemOptions: readonly SegmentOption<UnitSystem>[] = [
    {
      value: 'metric',
      label: 'account.settings.unitsMetric',
      note: 'account.settings.unitsMetricNote',
    },
    {
      value: 'imperial',
      label: 'account.settings.unitsImperial',
      note: 'account.settings.unitsImperialNote',
    },
  ];
  protected readonly selectedUnitSystem = computed(() =>
    selected(this.unitSystemOptions, this.unitSystem()),
  );

  protected readonly isLoggedIn = inject(AuthService).isAuthenticated;
  protected readonly pollenTypes = this.pollenSync.types;
  protected readonly pollenSyncEnabled = this.pollenSync.syncEnabled;
  protected readonly pollenSyncBusy = signal(false);
  // Folgt dem Serverzustand, wird bei einem Fehler zurückgesetzt, damit die Checkbox nicht lügt
  protected readonly pollenSyncChecked = linkedSignal(() => this.pollenSyncEnabled());
  protected readonly pollenOptions = POLLEN_TYPES.map((type) => ({
    value: type,
    label: POLLEN_NAME_KEY[type],
  }));

  protected isPollenSelected(type: PollenType): boolean {
    return this.pollenTypes().includes(type);
  }

  protected onTogglePollen(type: PollenType): void {
    this.pollenSync.toggleType(type);
  }

  // Ankreuzen ist die ausdrückliche Einwilligung, der Text steht direkt daneben
  protected onPollenSyncChange(enabled: boolean): void {
    this.pollenSyncChecked.set(enabled);
    this.pollenSyncBusy.set(true);
    const action = enabled ? this.pollenSync.enableSync() : this.pollenSync.disableSync();
    action
      .pipe(
        finalize(() => this.pollenSyncBusy.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        error: () => {
          this.pollenSyncChecked.set(this.pollenSyncEnabled());
          toasts.showToast(this.i18n.t('account.settings.pollenSyncFailed'), {
            severity: ToastSeverity.ERROR,
          });
        },
      });
  }

  protected onNearbySourceChange(source: NearbySource): void {
    this.settingsService.setNearbySource(source);
  }

  protected onUnitSystemChange(system: UnitSystem): void {
    this.settingsService.setUnitSystem(system);
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NearbySettlement } from '../../../core/models/overpass.models';
import { SettingsService } from '../../../core/services/settings.service';
import { WeatherService } from '../../../core/services/weather.service';
import { MetricValuePipe } from '../../pipes/metric-value.pipe';
import { WeatherIconUrlPipe } from '../../pipes/weather-icon-url.pipe';

@Component({
  selector: 'app-nearby-settlement-marker',
  imports: [MetricValuePipe, WeatherIconUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nearby-settlement-marker.html',
  styleUrl: './nearby-settlement-marker.scss',
})
export class NearbySettlementMarker {
  readonly settlement = input.required<NearbySettlement>();
  // Für per Klick angelegte Marker, die direkt aufgeklappt starten sollen
  readonly initiallyExpanded = input(false);
  readonly detailsRequested = output<void>();
  // Emitted bei Click auf Marker für z-index (damit es auf jeden Fall über anderen Markern liegt
  readonly activated = output<void>();

  private readonly weatherService = inject(WeatherService);
  protected readonly units = inject(SettingsService).unitSystem;

  protected readonly expanded = linkedSignal(() => this.initiallyExpanded());

  // String statt {lat, lon}-Objekt, sonst dedupelt resource() nicht richtig
  private readonly weatherResource = rxResource({
    params: () => `${this.settlement().lat},${this.settlement().lon}`,
    stream: () => {
      const { lat, lon } = this.settlement();
      return this.weatherService.getWeather(lat, lon, 'preview', 0, 0);
    },
  });

  protected readonly current = computed(() => this.weatherResource.value()?.current);

  // Von außen aufrufbar, z.B. wenn auf der Karte ein Ort mit gleichem Namen angeklickt wird
  expand(): void {
    this.expanded.set(true);
    this.activated.emit();
  }

  protected toggle(): void {
    this.expanded.update((value) => !value);
    this.activated.emit();
  }

  protected onDetailsClick(event: Event): void {
    event.stopPropagation();
    this.detailsRequested.emit();
  }
}

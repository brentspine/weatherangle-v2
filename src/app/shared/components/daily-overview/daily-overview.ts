import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DailyWeather } from '../../../core/models/weather.models';
import { I18nService, TranslationKey } from '../../../core/services/i18n.service';
import { SettingsService } from '../../../core/services/settings.service';
import { formatMetric } from '../../utils/units.util';
import { MetricValuePipe } from '../../pipes/metric-value.pipe';
import { WeatherIconUrlPipe } from '../../pipes/weather-icon-url.pipe';
import { compassKey, weatherCodeKey } from '../../utils/weather-code.util';
import { MetricGrid, MetricItem } from '../metric-grid/metric-grid';

@Component({
  selector: 'app-daily-overview',
  imports: [MetricGrid, MetricValuePipe, WeatherIconUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './daily-overview.html',
  styleUrl: './daily-overview.scss',
})
export class DailyOverview {
  readonly day = input.required<DailyWeather>();

  protected readonly i18n = inject(I18nService);
  protected readonly units = inject(SettingsService).unitSystem;

  // Bleibt beim Tageswechsel offen, wer Details will, will sie meist für alle Tage
  protected readonly expanded = signal(false);

  protected readonly description = computed(() =>
    this.i18n.t(weatherCodeKey(this.day().weatherCode)),
  );

  protected readonly keyMetrics = computed<MetricItem[]>(() => {
    const day = this.day();
    const t = (key: TranslationKey) => this.i18n.t(key);
    const wind =
      day.windSpeedMax === undefined
        ? undefined
        : formatMetric(day.windSpeedMax, 'kmh', this.units()) +
          (day.windDirectionDominant === undefined
            ? ''
            : ` ${t(compassKey(day.windDirectionDominant))}`);
    return [
      {
        icon: 'water_drop',
        value: day.precipitationSum,
        unit: 'mm',
        label: t('metric.precipitation'),
        hint: t('hint.precipitationSum'),
      },
      {
        icon: 'rainy',
        value: day.precipitationProbabilityMax,
        unit: 'percent',
        label: t('metric.precipitationProbability'),
        hint: t('hint.precipitationProbabilityMax'),
      },
      {
        icon: 'air',
        value: wind,
        unit: 'text',
        label: t('metric.windMax'),
        hint: t('hint.windMax'),
      },
      {
        icon: 'flare',
        value: day.uvIndexMax,
        unit: 'index',
        label: t('metric.uvIndex'),
        hint: t('hint.uvIndex'),
      },
      {
        icon: 'wb_twilight',
        value: day.sunrise,
        unit: 'time',
        label: t('metric.sunrise'),
        hint: t('hint.sunrise'),
      },
      {
        icon: 'bedtime',
        value: day.sunset,
        unit: 'time',
        label: t('metric.sunset'),
        hint: t('hint.sunset'),
      },
    ];
  });

  protected readonly detailMetrics = computed<MetricItem[]>(() => {
    const day = this.day();
    const t = (key: TranslationKey) => this.i18n.t(key);
    const metrics: MetricItem[] = [
      {
        icon: 'thermostat',
        value: day.apparentTemperatureMax,
        unit: 'celsius',
        label: t('metric.feelsLikeMax'),
        hint: t('hint.feelsLikeMax'),
      },
      {
        icon: 'thermostat',
        value: day.apparentTemperatureMin,
        unit: 'celsius',
        label: t('metric.feelsLikeMin'),
        hint: t('hint.feelsLikeMin'),
      },
      {
        icon: 'storm',
        value: day.windGustsMax,
        unit: 'kmh',
        label: t('metric.windGusts'),
        hint: t('hint.windGusts'),
      },
      {
        icon: 'light_mode',
        value: day.daylightDuration,
        unit: 'durationSeconds',
        label: t('metric.daylight'),
        hint: t('hint.daylight'),
      },
      {
        icon: 'wb_sunny',
        value: day.sunshineDuration,
        unit: 'durationSeconds',
        label: t('metric.sunshine'),
        hint: t('hint.sunshine'),
      },
      {
        icon: 'schedule',
        value: day.precipitationHours,
        unit: 'hours',
        label: t('metric.precipitationHours'),
        hint: t('hint.precipitationHours'),
      },
    ];
    // Nur anzeigen, wenn es tatsächlich etwas davon gibt
    if (day.rainSum) {
      metrics.push({
        icon: 'rainy_light',
        value: day.rainSum,
        unit: 'mm',
        label: t('metric.rainSum'),
        hint: t('hint.rainSum'),
      });
    }
    if (day.showersSum) {
      metrics.push({
        icon: 'rainy_heavy',
        value: day.showersSum,
        unit: 'mm',
        label: t('metric.showersSum'),
        hint: t('hint.showersSum'),
      });
    }
    if (day.snowfallSum) {
      metrics.push({
        icon: 'ac_unit',
        value: day.snowfallSum,
        unit: 'cm',
        label: t('metric.snowfall'),
        hint: t('hint.snowfall'),
      });
    }
    metrics.push({
      icon: 'solar_power',
      value: day.shortwaveRadiationSum,
      unit: 'mjm2',
      label: t('metric.radiation'),
      hint: t('hint.radiation'),
    });
    return metrics;
  });

  protected toggleExpanded(): void {
    this.expanded.update((value) => !value);
  }
}

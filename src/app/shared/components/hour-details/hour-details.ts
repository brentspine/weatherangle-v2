import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HourlyWeather } from '../../../core/models/weather.models';
import { I18nService, TranslationKey } from '../../../core/services/i18n.service';
import { hourLabel } from '../../utils/hourly.util';
import { compassKey, weatherCodeKey } from '../../utils/weather-code.util';
import { MetricGrid, MetricItem } from '../metric-grid/metric-grid';

@Component({
  selector: 'app-hour-details',
  imports: [MetricGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hour-details.html',
  styleUrl: './hour-details.scss',
})
export class HourDetails {
  readonly hour = input.required<HourlyWeather>();
  readonly closed = output<void>();

  protected readonly i18n = inject(I18nService);

  protected readonly title = computed(() => hourLabel(this.hour().time));
  protected readonly description = computed(() =>
    this.i18n.t(weatherCodeKey(this.hour().weatherCode)),
  );

  protected readonly metrics = computed<MetricItem[]>(() => {
    const hour = this.hour();
    const t = (key: TranslationKey) => this.i18n.t(key);
    const metrics: MetricItem[] = [
      {
        icon: 'thermostat',
        value: hour.apparentTemperature,
        unit: 'celsius',
        label: t('metric.feelsLike'),
        hint: t('hint.feelsLike'),
      },
      {
        icon: 'humidity_percentage',
        value: hour.relativeHumidity,
        unit: 'percent',
        label: t('metric.humidity'),
        hint: t('hint.humidity'),
      },
      {
        icon: 'dew_point',
        value: hour.dewPoint,
        unit: 'celsius',
        label: t('metric.dewPoint'),
        hint: t('hint.dewPoint'),
      },
      {
        icon: 'water_drop',
        value: hour.precipitation,
        unit: 'mm',
        label: t('metric.precipitation'),
        hint: t('hint.precipitationHour'),
      },
    ];
    if (hour.snowfall) {
      metrics.push({
        icon: 'ac_unit',
        value: hour.snowfall,
        unit: 'cm',
        label: t('metric.snowfall'),
        hint: t('hint.snowfall'),
      });
    }
    metrics.push(
      {
        icon: 'cloud',
        value: hour.cloudCover,
        unit: 'percent',
        label: t('metric.cloudCover'),
        hint: t('hint.cloudCover'),
      },
      {
        icon: 'visibility',
        value: hour.visibility,
        unit: 'km',
        label: t('metric.visibility'),
        hint: t('hint.visibility'),
      },
      {
        icon: 'compress',
        value: hour.pressureMsl,
        unit: 'hPa',
        label: t('metric.pressure'),
        hint: t('hint.pressure'),
      },
      {
        icon: 'storm',
        value: hour.windGusts10m,
        unit: 'kmh',
        label: t('metric.windGusts'),
        hint: t('hint.windGusts'),
      },
      {
        icon: 'explore',
        value:
          hour.windDirection10m === undefined ? undefined : t(compassKey(hour.windDirection10m)),
        unit: 'text',
        label: t('metric.windDirection'),
        hint: t('hint.windDirection'),
      },
    );
    return metrics;
  });
}

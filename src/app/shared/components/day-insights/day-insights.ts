import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { AirQualityHour, PollenType } from '../../../core/models/air-quality.models';
import { WeatherWarning } from '../../../core/models/warning.models';
import { Forecast } from '../../../core/models/weather.models';
import { I18nService } from '../../../core/services/i18n.service';
import { SettingsService } from '../../../core/services/settings.service';
import { WeatherIconUrlPipe } from '../../pipes/weather-icon-url.pipe';
import { Insight, InsightParam } from '../../utils/insights/insight.models';
import { buildInsights } from '../../utils/insights/insight-selector';
import { formatMeasure } from '../../utils/units.util';

interface InsightView {
  id: string;
  text: string;
  icon: string;
  caution: boolean;
  funFact: boolean;
}

interface HeadlineView {
  text: string;
  weatherCode?: number;
  isDay: boolean;
}

@Component({
  selector: 'app-day-insights',
  imports: [WeatherIconUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './day-insights.html',
  styleUrl: './day-insights.scss',
})
export class DayInsights {
  readonly forecast = input.required<Forecast>();
  /** Gewählter Tag als "YYYY-MM-DD" */
  readonly dayIso = input.required<string>();
  /** null, solange Warnungen laden oder nicht verfügbar sind */
  readonly warnings = input<WeatherWarning[] | null>(null);
  /** Stündliche Luftqualität, null solange sie lädt oder fehlt */
  readonly airQuality = input<readonly AirQualityHour[] | null>(null);
  /** Pollenarten des Nutzers mit Warnung und ihre Tage */
  readonly pollenAlertDays = input<readonly { type: PollenType; days: readonly string[] }[]>([]);

  protected readonly i18n = inject(I18nService);
  private readonly units = inject(SettingsService).unitSystem;

  // Minütlich neu rechnen, damit Begrüßung und "Sonnenuntergang in" aktuell bleiben
  private readonly now = toSignal(interval(60_000).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });

  private readonly insights = computed(() => {
    const nowMs = this.now();
    return buildInsights({
      forecast: this.forecast(),
      dayIso: this.dayIso(),
      nowMs,
      browserOffsetMinutes: -new Date(nowMs).getTimezoneOffset(),
      warnings: this.warnings(),
      airQuality: this.airQuality(),
      pollenAlertDays: this.pollenAlertDays(),
    });
  });

  protected readonly headline = computed<HeadlineView | null>(() => {
    const headline = this.insights().find((insight) => insight.kind === 'headline');
    return headline
      ? {
          text: this.render(headline),
          weatherCode: headline.weatherCode,
          isDay: headline.key !== 'insight.headline.tonight',
        }
      : null;
  });

  protected readonly items = computed<InsightView[]>(() =>
    this.insights()
      .filter((insight) => insight.kind !== 'headline')
      .map((insight) => ({
        id: insight.id,
        text: this.render(insight),
        icon: insight.icon,
        caution: !!insight.caution,
        funFact: insight.kind === 'funfact',
      })),
  );

  private readonly locale = this.i18n.locale;

  private readonly numberFormat = computed(
    () => new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 1 }),
  );

  // Datumswerte sind Ortstage, deshalb als UTC Mittag formatieren, damit sich nichts verschiebt
  private readonly weekdayFormat = computed(
    () => new Intl.DateTimeFormat(this.locale(), { weekday: 'long', timeZone: 'UTC' }),
  );
  private readonly dateFormat = computed(
    () =>
      new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  );

  private render(insight: Insight): string {
    const params: Record<string, string> = {};
    for (const [name, value] of Object.entries(insight.params ?? {})) {
      params[name] = this.formatParam(value);
    }
    return this.i18n.t(insight.key, params);
  }

  private formatParam(value: InsightParam): string {
    if (typeof value === 'number') {
      return this.numberFormat().format(value);
    }
    if (typeof value === 'string') {
      return value;
    }
    if ('key' in value) {
      return this.i18n.t(value.key);
    }
    if ('weekday' in value) {
      return this.weekdayFormat().format(new Date(`${value.weekday}T12:00Z`));
    }
    if ('date' in value) {
      return this.dateFormat().format(new Date(`${value.date}T12:00Z`));
    }
    if ('measure' in value) {
      return formatMeasure(value.measure, value.unit, this.units(), (n) =>
        this.numberFormat().format(n),
      );
    }
    const h = Math.floor(value.minutes / 60);
    const m = Math.round(value.minutes % 60);
    return h > 0
      ? this.i18n.t('insight.duration.hm', { h, m })
      : this.i18n.t('insight.duration.m', { m });
  }
}

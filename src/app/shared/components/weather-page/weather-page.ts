import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { toasts, ToastSeverity } from 'brents-toasts';
import { tap } from 'rxjs';
import { Place } from '../../../core/models/auth.models';
import { Location } from '../../../core/models/location.models';
import { NearbySettlement } from '../../../core/models/overpass.models';
import { Forecast } from '../../../core/models/weather.models';
import { AttributionService } from '../../../core/services/attribution.service';
import { AirQualityService } from '../../../core/services/air-quality.service';
import { AuthService } from '../../../core/services/auth.service';
import { PollenSyncService } from '../../../core/services/pollen-sync.service';
import { BackgroundService } from '../../../core/services/background-service';
import { I18nService } from '../../../core/services/i18n.service';
import { SettingsService } from '../../../core/services/settings.service';
import { UserService } from '../../../core/services/user.service';
import { WarningService } from '../../../core/services/warning.service';
import { WeatherService } from '../../../core/services/weather.service';
import { deriveWeatherDescription } from '../../utils/weather-description.util';
import { currentHourIndex, hoursForDay } from '../../utils/hourly.util';
import { dateOf, localIso } from '../../utils/insights/insight-time';
import { compassKey, weatherCodeKey } from '../../utils/weather-code.util';
import { formatMetric } from '../../utils/units.util';
import { buildPollenAlerts } from '../../utils/pollen/pollen-alerts';
import { DayMonthPipe } from '../../pipes/day-month.pipe';
import { MetricValuePipe } from '../../pipes/metric-value.pipe';
import { DailyOverview } from '../daily-overview/daily-overview';
import { DayInsights } from '../day-insights/day-insights';
import { DayNav } from '../day-nav/day-nav';
import { HourDetails } from '../hour-details/hour-details';
import { HourlyStrip } from '../hourly-strip/hourly-strip';
import { IconToggleButton } from '../icon-toggle-button/icon-toggle-button';
import { LoadingSpinner } from '../loading-spinner/loading-spinner';
import { WeatherCard } from '../weather-card/weather-card';
import { WeatherMap } from '../weather-map/weather-map';
import { WeatherWarnings } from '../weather-warnings/weather-warnings';

@Component({
  selector: 'app-weather-page',
  imports: [
    DayNav,
    WeatherCard,
    HourlyStrip,
    HourDetails,
    DailyOverview,
    DayInsights,
    IconToggleButton,
    WeatherMap,
    WeatherWarnings,
    LoadingSpinner,
    MetricValuePipe,
    DayMonthPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './weather-page.html',
  styleUrl: './weather-page.scss',
})
export class WeatherPage {
  readonly location = input.required<Location>();

  private readonly weatherService = inject(WeatherService);
  private readonly warningService = inject(WarningService);
  private readonly airQualityService = inject(AirQualityService);
  private readonly settingsService = inject(SettingsService);
  // Übernimmt beim ersten Gebrauch die Serverkopie der Pollenarten, falls synchronisiert
  private readonly pollenTypes = inject(PollenSyncService).types;
  private readonly attributionService = inject(AttributionService);
  private readonly backgroundService = inject(BackgroundService);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly i18n = inject(I18nService);
  protected readonly units = this.settingsService.unitSystem;

  // Beobachtet lat und lon und lädt bei Änderungen via weatherService automatisch den neuen Forecast.
  // Der Vortag wird mitgeladen, damit die Infokarte mit gestern vergleichen kann.
  protected readonly forecastResource = rxResource({
    params: () => ({ lat: this.location().lat, lon: this.location().lon }),
    stream: ({ params }) => this.weatherService.getWeather(params.lat, params.lon, 'full', 1, 10),
  });

  // Rohdaten inklusive Vortag, nur für die Infokarte
  protected readonly rawForecast = computed(() =>
    this.forecastResource.hasValue() ? this.forecastResource.value() : undefined,
  );

  // Ohne den Vortag, damit die Tagesnavigation weiterhin mit heute beginnt
  private readonly forecast = computed<Forecast | undefined>(() => {
    const raw = this.rawForecast();
    if (!raw) {
      return undefined;
    }
    const todayIso = raw.current?.time
      ? dateOf(raw.current.time)
      : localIso(Date.now(), raw.timezone.utcOffsetSeconds / 60).slice(0, 10);
    return { ...raw, daily: raw.daily?.filter((day) => dateOf(day.time) >= todayIso) };
  });

  protected readonly daily = computed(() => this.forecast()?.daily ?? []);
  protected readonly current = computed(() => this.forecast()?.current);

  // Wird hier geladen, weil Warnungskarte und Infokarte dieselbe Antwort brauchen
  protected readonly warningsResource = rxResource({
    params: () => ({ lat: this.location().lat, lon: this.location().lon }),
    stream: ({ params }) =>
      this.warningService
        .getWarnings(params.lat, params.lon)
        .pipe(
          tap((response) =>
            this.attributionService.recordWarningSource(response.provider, response.attribution),
          ),
        ),
  });

  protected readonly warningsResponse = computed(() =>
    this.warningsResource.hasValue() ? this.warningsResource.value() : undefined,
  );

  // Für die Infokarte nur, wenn die Warnungen wirklich bekannt sind
  protected readonly knownWarnings = computed(() => {
    const response = this.warningsResponse();
    return response && (response.status === 'FRESH' || response.status === 'STALE')
      ? response.warnings
      : null;
  });

  // Luftqualität und Pollen, parallel zum Forecast. Ein Fehler blendet nur diese Teile aus
  protected readonly airQualityResource = rxResource({
    params: () => ({ lat: this.location().lat, lon: this.location().lon }),
    stream: ({ params }) => this.airQualityService.getAirQuality(params.lat, params.lon),
  });

  protected readonly airQualityHours = computed(() =>
    this.airQualityResource.hasValue() ? this.airQualityResource.value().hourly : null,
  );

  // Persönliche Pollenwarnungen, nur wenn der Nutzer Pollenarten gewählt hat
  protected readonly pollenResult = computed(() => {
    const types = this.pollenTypes();
    if (types.length === 0 || !this.airQualityResource.hasValue()) {
      return null;
    }
    const airQuality = this.airQualityResource.value();
    return buildPollenAlerts({
      hours: airQuality.hourly,
      types,
      offsetMinutes: airQuality.timezone.utcOffsetSeconds / 60,
      nowMs: Date.now(),
    });
  });

  protected readonly pollenAlerts = computed(() => this.pollenResult()?.alerts ?? []);
  protected readonly pollenNoData = computed(() => this.pollenResult()?.noData ?? false);
  protected readonly pollenTodayIso = computed(() => this.pollenResult()?.todayIso ?? null);
  protected readonly pollenAlertDays = computed(() =>
    this.pollenAlerts().map((alert) => ({
      type: alert.type,
      days: alert.days.map((day) => day.dayIso),
    })),
  );

  protected readonly selectedDayIndex = signal(0);
  protected readonly selectedDaily = computed(() => this.daily()[this.selectedDayIndex()]);
  protected readonly selectedDayIso = computed(() => dateOf(this.selectedDaily()?.time));

  // Stunden des gewählten Tages
  protected readonly dayHours = computed(() => {
    const day = this.selectedDaily();
    const hourly = this.forecast()?.hourly ?? [];
    return day ? hoursForDay(hourly, day.time) : [];
  });

  protected readonly currentHourIndex = computed(() =>
    currentHourIndex(this.dayHours(), this.current()?.time),
  );

  // Wird bei Tages- oder Ortswechsel automatisch zurückgesetzt
  protected readonly selectedHourIndex = linkedSignal<unknown, number | null>({
    source: () => [this.selectedDayIndex(), this.location()],
    computation: () => null,
  });

  protected readonly selectedHour = computed(() => {
    const index = this.selectedHourIndex();
    return index === null ? undefined : this.dayHours()[index];
  });

  // Kurze Zusammenfassung der aktuellen Werte unter dem Ortsnamen
  protected readonly currentSummary = computed(() => {
    const current = this.current();
    if (!current) {
      return null;
    }
    const windDirection =
      current.windDirection === undefined
        ? ''
        : ` ${this.i18n.t(compassKey(current.windDirection))}`;
    return {
      description: this.i18n.t(weatherCodeKey(current.weatherCode)),
      feelsLike: current.apparentTemperature,
      humidity: current.relativeHumidity,
      wind:
        current.windSpeed === undefined
          ? undefined
          : `${formatMetric(current.windSpeed, 'kmh', this.units())}${windDirection}`,
    };
  });

  // Für die große Temperaturanzeige rechts
  protected readonly rightTemperature = computed(() => {
    const current = this.current();
    if (current?.temperature !== undefined) {
      return current.temperature;
    }
    const today = this.daily()[0];
    return today?.temperatureMax ?? today?.temperatureMean;
  });

  private readonly place = computed<Place>(() => ({
    lat: this.location().lat,
    lon: this.location().lon,
  }));

  protected readonly isStartPage = computed(() => this.userService.isStartLocation(this.place()));
  protected readonly isFavorite = computed(() => this.userService.isFavourite(this.place()));

  protected readonly placeName = computed(
    () => this.location().name ?? this.location().displayName,
  );

  constructor() {
    effect(() => {
      const forecast = this.forecast();
      if (!forecast) {
        return;
      }
      this.backgroundService.updateBackgroundByWeather(deriveWeatherDescription(forecast));
    });
  }

  protected onStartPageToggled(active: boolean): void {
    if (!this.authService.isAuthenticated()) {
      this.showLoginRequiredToast();
      return;
    }
    const request = active
      ? this.userService.setStartLocation(this.place())
      : this.userService.clearStartLocation();
    request.subscribe({
      error: (err) => console.error('Failed to update start location', err),
    });
  }

  protected onFavoriteToggled(active: boolean): void {
    if (!this.authService.isAuthenticated()) {
      this.showLoginRequiredToast();
      return;
    }
    const request = active
      ? this.userService.addFavourite(this.place())
      : this.userService.removeFavourite(this.place());
    request.subscribe({
      error: (err) => console.error('Failed to update favourite', err),
    });
  }

  private showLoginRequiredToast(): void {
    toasts.showToast(this.i18n.t('weather.loginRequired'), {
      severity: ToastSeverity.WARNING,
    });
  }

  protected onDaySelected(index: number): void {
    this.selectedDayIndex.set(index);
  }

  protected onHourSelected(index: number | null): void {
    this.selectedHourIndex.set(index);
  }

  // Damit der Name nicht neu geladen werden muss, wenn man auf die Karte klickt
  protected onNearbySettlementSelected(settlement: NearbySettlement): void {
    // Wie im Header: bereits aufgelöster Ort als Navigation State, spart den erneuten Reverse-Request
    this.router.navigate(['/places', `@${settlement.lat},${settlement.lon}`], {
      state: settlement.location ? { location: settlement.location } : undefined,
    });
  }
}

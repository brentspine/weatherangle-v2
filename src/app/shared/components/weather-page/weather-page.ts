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
import { Place } from '../../../core/models/auth.models';
import { Location } from '../../../core/models/location.models';
import { NearbySettlement } from '../../../core/models/overpass.models';
import { AuthService } from '../../../core/services/auth.service';
import { BackgroundService } from '../../../core/services/background-service';
import { I18nService } from '../../../core/services/i18n.service';
import { UserService } from '../../../core/services/user.service';
import { WeatherService } from '../../../core/services/weather.service';
import { deriveWeatherDescription } from '../../utils/weather-description.util';
import { currentHourIndex, hoursForDay } from '../../utils/hourly.util';
import { compassKey, weatherCodeKey } from '../../utils/weather-code.util';
import { DayMonthPipe } from '../../pipes/day-month.pipe';
import { MetricValuePipe } from '../../pipes/metric-value.pipe';
import { DailyOverview } from '../daily-overview/daily-overview';
import { DayNav } from '../day-nav/day-nav';
import { HourDetails } from '../hour-details/hour-details';
import { HourlyStrip } from '../hourly-strip/hourly-strip';
import { IconToggleButton } from '../icon-toggle-button/icon-toggle-button';
import { LoadingSpinner } from '../loading-spinner/loading-spinner';
import { WeatherCard } from '../weather-card/weather-card';
import { WeatherMap } from '../weather-map/weather-map';

@Component({
  selector: 'app-weather-page',
  imports: [
    DayNav,
    WeatherCard,
    HourlyStrip,
    HourDetails,
    DailyOverview,
    IconToggleButton,
    WeatherMap,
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
  private readonly backgroundService = inject(BackgroundService);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly i18n = inject(I18nService);

  // Beobachtet lat und lon und lädt bei Änderungen via weatherService automatisch den neuen Forecast
  protected readonly forecastResource = rxResource({
    params: () => ({ lat: this.location().lat, lon: this.location().lon }),
    stream: ({ params }) => this.weatherService.getWeather(params.lat, params.lon, 'full', 0, 10),
  });

  protected readonly daily = computed(() => this.forecastResource.value()?.daily ?? []);
  protected readonly current = computed(() => this.forecastResource.value()?.current);

  protected readonly selectedDayIndex = signal(0);
  protected readonly selectedDaily = computed(() => this.daily()[this.selectedDayIndex()]);

  // Stunden des gewählten Tages
  protected readonly dayHours = computed(() => {
    const day = this.selectedDaily();
    const hourly = this.forecastResource.value()?.hourly ?? [];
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
      current.windDirection === undefined ? '' : ` ${this.i18n.t(compassKey(current.windDirection))}`;
    return {
      description: this.i18n.t(weatherCodeKey(current.weatherCode)),
      feelsLike: current.apparentTemperature,
      humidity: current.relativeHumidity,
      wind:
        current.windSpeed === undefined
          ? undefined
          : `${Math.round(current.windSpeed)} km/h${windDirection}`,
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

  protected readonly placeName = computed(() => this.location().name ?? this.location().displayName);

  constructor() {
    effect(() => {
      const forecast = this.forecastResource.value();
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
    this.router.navigate(['/places', `@${settlement.lat},${settlement.lon}`]);
  }
}

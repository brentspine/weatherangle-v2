import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AttributionService } from '../../core/services/attribution.service';
import { BackgroundService } from '../../core/services/background-service';
import { I18nService, TranslationKey } from '../../core/services/i18n.service';
import { Header } from '../../shared/components/header/header';

interface Credit {
  label: TranslationKey;
  name: string;
  url: string;
  license?: string;
}

interface WarningProviderInfo {
  name: string;
  url: string;
}

// Bekannte Warnungsanbieter des Backends, Schlüssel ist die Anbieter-ID aus der API
const WARNING_PROVIDERS: Record<string, WarningProviderInfo> = {
  openweathermap: { name: 'OpenWeather', url: 'https://openweathermap.org/' },
  google: { name: 'Google', url: 'https://developers.google.com/maps/documentation/weather' },
};

const CREDITS: Credit[] = [
  {
    label: 'about.credit.weather',
    name: 'Open-Meteo',
    url: 'https://open-meteo.com/',
    license: 'CC BY 4.0',
  },
  {
    label: 'about.credit.airQuality',
    name: 'Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo',
    url: 'https://atmosphere.copernicus.eu/',
  },
  {
    label: 'about.credit.geocoding',
    name: 'Nominatim, © OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
    license: 'ODbL',
  },
  {
    label: 'about.credit.nearby',
    name: 'Nominatim and Overpass API, © OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
    license: 'ODbL',
  },
  {
    label: 'about.credit.mapTiles',
    name: '© OpenStreetMap contributors',
    url: 'https://www.openstreetmap.org/copyright',
  },
  { label: 'about.credit.mapLibrary', name: 'Leaflet', url: 'https://leafletjs.com/' },
  {
    label: 'about.credit.icons',
    name: 'Material Symbols by Google',
    url: 'https://fonts.google.com/icons',
    license: 'Apache 2.0',
  },
  { label: 'about.credit.errorImages', name: 'HTTP Dogs', url: 'https://http.dog/' },
];

interface Goal {
  label: TranslationKey;
  text: TranslationKey;
}

interface StackGroup {
  label: TranslationKey;
  items: string[];
}

const GOALS: Goal[] = [
  { label: 'about.goal.architecture', text: 'about.goal.architectureText' },
  { label: 'about.goal.security', text: 'about.goal.securityText' },
  { label: 'about.goal.caching', text: 'about.goal.cachingText' },
];

const STACK: StackGroup[] = [
  {
    label: 'about.stack.frontend',
    items: ['Angular 21', 'TypeScript', 'RxJS', 'Signals', 'Bootstrap', 'Leaflet', 'Vitest'],
  },
  {
    label: 'about.stack.backend',
    items: ['Spring Boot 4', 'Java 17', 'Spring Security', 'JWT', 'Spring Data JPA', 'H2', 'Maven'],
  },
];

@Component({
  selector: 'app-about',
  imports: [Header],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.html',
  styleUrl: './about.scss',
})
export class About {
  protected readonly i18n = inject(I18nService);
  private readonly attributionService = inject(AttributionService);

  protected readonly goals = GOALS;
  protected readonly stack = STACK;
  protected readonly credits = CREDITS;

  protected readonly warningProvider = computed(() => {
    const source = this.attributionService.warningSource();
    if (!source) {
      return null;
    }
    return WARNING_PROVIDERS[source.provider] ?? { name: source.attribution ?? source.provider, url: null };
  });

  // Gleiche Urheber nur einmal aufführen
  protected readonly backgroundCredits = (() => {
    const seen = new Set<string>();
    return inject(BackgroundService).allBackgrounds.filter((bg) => {
      const key = `${bg.authorName}|${bg.authorLink}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  })();
}

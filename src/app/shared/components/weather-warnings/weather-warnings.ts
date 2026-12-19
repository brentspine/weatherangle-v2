import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  WarningResponse,
  WarningSeverity,
  WeatherWarning,
} from '../../../core/models/warning.models';
import { I18nService, TranslationKey } from '../../../core/services/i18n.service';
import { PollenAlert, PollenLevel } from '../../utils/pollen/pollen-alerts';
import { POLLEN_NAME_KEY } from '../../utils/pollen/pollen-names';
import { addDays } from '../../utils/insights/insight-time';

type WarningsState = 'loading' | 'unavailable' | 'notCovered' | 'empty' | 'list';

interface WarningView {
  id: string;
  title: string;
  severity: WarningSeverity;
  severityLabel: string | null;
  period: string | null;
  areaName: string | null;
  description: string | null;
  instructions: string[];
  sourceName: string | null;
  sourceUrl: string | null;
}

interface PollenAlertView {
  id: string;
  title: string;
  severity: PollenLevel;
  levelLabel: string;
  period: string;
  days: { label: string; level: string }[];
}

// Eigene Begriffe für Pollen: "mässig / stark / sehr stark" statt der Warnstufen
const POLLEN_LEVEL_KEY: Record<PollenLevel, TranslationKey> = {
  MINOR: 'pollen.level.minor',
  MODERATE: 'pollen.level.moderate',
  SEVERE: 'pollen.level.severe',
};

const SEVERITY_RANK: Record<WarningSeverity, number> = {
  EXTREME: 0,
  SEVERE: 1,
  MODERATE: 2,
  MINOR: 3,
  UNKNOWN: 4,
};

const SEVERITY_KEY: Record<WarningSeverity, TranslationKey | null> = {
  EXTREME: 'warnings.severity.extreme',
  SEVERE: 'warnings.severity.severe',
  MODERATE: 'warnings.severity.moderate',
  MINOR: 'warnings.severity.minor',
  UNKNOWN: null,
};

@Component({
  selector: 'app-weather-warnings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './weather-warnings.html',
  styleUrl: './weather-warnings.scss',
})
export class WeatherWarnings {
  // Geladen wird in WeatherPage, damit sich die Infokarte dieselbe Antwort teilen kann
  readonly response = input<WarningResponse | undefined>();
  readonly loading = input(false);
  readonly failed = input(false);
  /** Persönliche Pollenwarnungen, unabhängig von den amtlichen Warnungen */
  readonly pollenAlerts = input<readonly PollenAlert[]>([]);
  /** Pollenarten gewählt, aber für diesen Ort gibt es keine Pollendaten */
  readonly pollenNoData = input(false);
  readonly pollenTodayIso = input<string | null>(null);

  protected readonly i18n = inject(I18nService);

  protected readonly state = computed<WarningsState>(() => {
    if (this.loading() && !this.response()) {
      return 'loading';
    }
    const response = this.response();
    if (!response || this.failed() || response.status === 'UNAVAILABLE') {
      return 'unavailable';
    }
    if (response.status === 'NOT_COVERED') {
      return 'notCovered';
    }
    return response.warnings.length > 0 ? 'list' : 'empty';
  });

  // Text für alle Zustände ohne Warnungsliste
  protected readonly emptyView = computed(() => {
    switch (this.state()) {
      case 'empty':
        return { message: this.noWarningsMessage() };
      case 'notCovered':
        return { message: this.i18n.t('warnings.notCovered') };
      case 'unavailable':
        return { message: this.i18n.t('warnings.unavailable') };
      default:
        return null;
    }
  });

  private noWarningsMessage(): string {
    const region = this.response()?.region?.name;
    return region
      ? this.i18n.t('warnings.noneForRegion', { region })
      : this.i18n.t('weather.noWarnings');
  }

  protected readonly hasPersonal = computed(
    () => this.pollenAlerts().length > 0 || this.pollenNoData(),
  );

  private readonly weekdayFormat = computed(
    () => new Intl.DateTimeFormat(this.i18n.locale(), { weekday: 'short', timeZone: 'UTC' }),
  );

  protected readonly pollenViews = computed<PollenAlertView[]>(() =>
    this.pollenAlerts().map((alert) => ({
      id: `pollen-${alert.type}`,
      title: this.i18n.t('pollen.alertTitle', { type: this.i18n.t(POLLEN_NAME_KEY[alert.type]) }),
      severity: alert.severity,
      levelLabel: this.i18n.t(POLLEN_LEVEL_KEY[alert.severity]),
      period:
        alert.firstDay === alert.lastDay
          ? this.dayLabel(alert.firstDay)
          : `${this.dayLabel(alert.firstDay)} ${this.i18n.t('warnings.until')} ${this.dayLabel(alert.lastDay)}`,
      days: alert.days.map((day) => ({
        label: this.dayLabel(day.dayIso),
        level: this.i18n.t(POLLEN_LEVEL_KEY[day.level]),
      })),
    })),
  );

  private dayLabel(dayIso: string): string {
    const today = this.pollenTodayIso();
    if (today && dayIso === today) {
      return this.i18n.t('pollen.today');
    }
    if (today && dayIso === addDays(today, 1)) {
      return this.i18n.t('pollen.tomorrow');
    }
    return this.weekdayFormat().format(new Date(`${dayIso}T12:00Z`));
  }

  protected readonly isStale = computed(() => this.response()?.status === 'STALE');

  protected readonly warnings = computed<WarningView[]>(() => {
    const warnings = this.response()?.warnings ?? [];
    return [...warnings]
      .sort(
        (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || timeOf(a) - timeOf(b),
      )
      .map((warning) => this.toView(warning));
  });

  private readonly dateFormat = computed(
    () =>
      new Intl.DateTimeFormat(this.i18n.locale(), {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
  );

  private toView(warning: WeatherWarning): WarningView {
    const severityKey = SEVERITY_KEY[warning.severity];
    return {
      id: warning.id,
      title: warning.title || warning.eventType || this.i18n.t('warnings.untitled'),
      severity: warning.severity,
      severityLabel: severityKey ? this.i18n.t(severityKey) : null,
      period: this.formatPeriod(warning.start, warning.end),
      areaName: warning.areaName,
      description: warning.description?.trim() || null,
      instructions: warning.instructions.filter((line) => line.trim().length > 0),
      sourceName: warning.sourceName,
      sourceUrl: isHttpUrl(warning.sourceUrl) ? warning.sourceUrl : null,
    };
  }

  private formatPeriod(start: string | null, end: string | null): string | null {
    const format = (value: string) => this.dateFormat().format(new Date(value));
    if (start && end) {
      return `${format(start)} ${this.i18n.t('warnings.until')} ${format(end)}`;
    }
    if (end) {
      return `${this.i18n.t('warnings.until')} ${format(end)}`;
    }
    if (start) {
      return `${this.i18n.t('warnings.from')} ${format(start)}`;
    }
    return null;
  }
}

function timeOf(warning: WeatherWarning): number {
  return warning.start ? new Date(warning.start).getTime() : 0;
}

// Quell-Links kommen vom Anbieter, deshalb nur http(s) zulassen
function isHttpUrl(value: string | null): value is string {
  return !!value && /^https?:\/\//i.test(value);
}

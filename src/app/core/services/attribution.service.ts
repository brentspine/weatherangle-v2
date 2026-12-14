import { Injectable, signal } from '@angular/core';

export interface WarningSource {
  provider: string;
  attribution: string | null;
}

const WARNING_SOURCE_STORAGE_KEY = 'weatherangle.warningSource';

// Merkt sich den zuletzt vom Backend genutzten Warnungsanbieter für die About-Seite
@Injectable({ providedIn: 'root' })
export class AttributionService {
  private readonly _warningSource = signal<WarningSource | null>(this.readStoredWarningSource());

  readonly warningSource = this._warningSource.asReadonly();

  recordWarningSource(provider: string | null, attribution: string | null): void {
    if (!provider) {
      return;
    }
    const current = this._warningSource();
    if (current?.provider === provider && current.attribution === attribution) {
      return;
    }
    const source: WarningSource = { provider, attribution };
    this._warningSource.set(source);
    try {
      localStorage.setItem(WARNING_SOURCE_STORAGE_KEY, JSON.stringify(source));
    } catch {
      // Speicher voll oder gesperrt, dann gilt der Wert nur für diese Sitzung
    }
  }

  private readStoredWarningSource(): WarningSource | null {
    try {
      const raw = localStorage.getItem(WARNING_SOURCE_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Partial<WarningSource>) : null;
      return typeof parsed?.provider === 'string'
        ? { provider: parsed.provider, attribution: parsed.attribution ?? null }
        : null;
    } catch {
      return null;
    }
  }
}

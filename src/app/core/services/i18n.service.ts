import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  Language,
  LANGUAGES,
  SUPPORTED_LANGUAGES,
} from '../i18n/languages';
import { TranslationKey } from '../i18n/translation.models';

export type { Language } from '../i18n/languages';
export type { TranslationKey } from '../i18n/translation.models';

// 'auto' folgt der Browsersprache, alles andere ist eine bewusste Wahl des Nutzers
export type LanguagePreference = Language | 'auto';

const LANGUAGE_STORAGE_KEY = 'weatherangle.language';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);

  readonly detectedLanguage = detectBrowserLanguage();
  private readonly _preference = signal<LanguagePreference>(readStoredPreference());

  readonly supportedLanguages = SUPPORTED_LANGUAGES;
  readonly preference = this._preference.asReadonly();
  readonly lang = computed<Language>(() => {
    const preference = this._preference();
    return preference === 'auto' ? this.detectedLanguage : preference;
  });
  // BCP 47 Locale für Intl Formatierungen der aktuellen Sprache
  readonly locale = computed(() => LANGUAGES[this.lang()].locale);

  private readonly translations = computed(() => LANGUAGES[this.lang()].translations);

  constructor() {
    // Screenreader und Silbentrennung brauchen die richtige Dokumentsprache
    effect(() => this.document.documentElement.setAttribute('lang', this.lang()));
  }

  // Platzhalter wie {region} werden durch params ersetzt, unbekannte bleiben stehen
  t(key: TranslationKey, params?: Record<string, string | number>): string {
    const text = this.translations()[key];
    if (!params) {
      return text;
    }
    return text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  }

  nativeName(lang: Language): string {
    return LANGUAGES[lang].nativeName;
  }

  // Eine konkrete Sprache wird gespeichert und überschreibt die Erkennung, 'auto' löscht den Eintrag
  setPreference(preference: LanguagePreference): void {
    this._preference.set(preference);
    try {
      if (preference === 'auto') {
        localStorage.removeItem(LANGUAGE_STORAGE_KEY);
      } else {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
      }
    } catch {
      // Speicher voll oder gesperrt, dann gilt die Wahl nur für diese Sitzung
    }
  }
}

function readStoredPreference(): LanguagePreference {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(stored) ? stored : 'auto';
  } catch {
    return 'auto';
  }
}

// Geht die bevorzugten Browsersprachen der Reihe nach durch und nimmt die erste unterstützte,
// "de-AT" passt dabei auf "de"
function detectBrowserLanguage(): Language {
  if (typeof navigator === 'undefined') {
    return DEFAULT_LANGUAGE;
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    const primary = candidate?.toLowerCase().split('-')[0];
    if (isLanguage(primary)) {
      return primary;
    }
  }
  return DEFAULT_LANGUAGE;
}

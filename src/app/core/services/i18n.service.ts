import { computed, Injectable, signal } from '@angular/core';
import { de } from '../i18n/de';
import { en } from '../i18n/en';

export type Language = 'en' | 'de';

export type TranslationKey = keyof typeof en;
type TranslationMap = Record<TranslationKey, string>;

const translationMap: Record<Language, TranslationMap> = { en, de };

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly _lang = signal<Language>(this.detectLanguage());

  readonly lang = this._lang.asReadonly();

  private readonly translations = computed<TranslationMap>(() => translationMap[this._lang()]);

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

  setLanguage(lang: Language): void {
    this._lang.set(lang);
  }

  private detectLanguage(): Language {
    const browserLang = navigator.language?.split('-')[0];
    return browserLang === 'de' ? 'de' : 'en';
  }
}

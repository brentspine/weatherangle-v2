import { de } from './de';
import { en } from './en';
import { fr } from './fr';
import { Translations } from './translation.models';

export interface LanguageDefinition {
  // Name in der eigenen Sprache, so wie er in der Sprachauswahl erscheint
  nativeName: string;
  // BCP 47 Locale für Intl Datums und Zahlenformate
  locale: string;
  // Zeichen des kurzen Wochentags in der Tagesnavigation
  weekdayLength: number;
  translations: Translations;
}

// Neue Sprache: Übersetzungsdatei neben en.ts anlegen (als Translations typisiert) und hier eintragen.
// Erkennung, Sprachauswahl, Datumsformate und <html lang> lesen alles aus dieser Liste.
export const LANGUAGES = {
  en: { nativeName: 'English', locale: 'en-GB', weekdayLength: 3, translations: en },
  de: { nativeName: 'Deutsch', locale: 'de-DE', weekdayLength: 2, translations: de },
  fr: { nativeName: 'Français', locale: 'fr-FR', weekdayLength: 3, translations: fr },
} as const satisfies Record<string, LanguageDefinition>;

export type Language = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: Language = 'en';

export const SUPPORTED_LANGUAGES = Object.keys(LANGUAGES) as Language[];

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
}

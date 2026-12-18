import type { en } from './en';

// Englisch ist die Referenz: jede weitere Sprache muss genau diese Schlüssel liefern
export type TranslationKey = keyof typeof en;
export type Translations = Record<TranslationKey, string>;

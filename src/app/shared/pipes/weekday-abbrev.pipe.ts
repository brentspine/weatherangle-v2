import { Pipe, PipeTransform } from '@angular/core';
import { Language } from '../../core/services/i18n.service';

const LOCALES: Record<Language, string> = { de: 'de-DE', en: 'en-GB' };

// Sprache wird als Argument übergeben, damit die Pipe pure bleibt und beim Sprachwechsel neu rechnet
@Pipe({ name: 'weekdayAbbrev' })
export class WeekdayAbbrevPipe implements PipeTransform {
  transform(value: string | Date, lang: Language = 'de'): string {
    const date = new Date(value);
    const weekday = new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'short' }).format(date);
    return lang === 'de' ? weekday.slice(0, 2) : weekday.slice(0, 3);
  }
}

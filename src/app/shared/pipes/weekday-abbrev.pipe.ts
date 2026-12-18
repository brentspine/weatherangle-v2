import { Pipe, PipeTransform } from '@angular/core';
import { DEFAULT_LANGUAGE, Language, LANGUAGES } from '../../core/i18n/languages';

// Sprache wird als Argument übergeben, damit die Pipe pure bleibt und beim Sprachwechsel neu rechnet
@Pipe({ name: 'weekdayAbbrev' })
export class WeekdayAbbrevPipe implements PipeTransform {
  transform(value: string | Date, lang: Language = DEFAULT_LANGUAGE): string {
    const { locale, weekdayLength } = LANGUAGES[lang];
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(value));
    return weekday.slice(0, weekdayLength);
  }
}

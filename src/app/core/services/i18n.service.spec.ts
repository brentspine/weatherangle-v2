import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../i18n/languages';
import { I18nService } from './i18n.service';

const STORAGE_KEY = 'weatherangle.language';

function createService(browserLanguages: string[]): I18nService {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(browserLanguages);
  TestBed.configureTestingModule({});
  return TestBed.inject(I18nService);
}

describe('I18nService', () => {
  beforeEach(() => localStorage.clear());

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('picks the first supported browser language', () => {
    const service = createService(['es-ES', 'fr-CA', 'de-DE']);
    expect(service.preference()).toBe('auto');
    expect(service.lang()).toBe('fr');
  });

  it('falls back to English when no browser language is supported', () => {
    expect(createService(['es-ES', 'it']).lang()).toBe('en');
  });

  it('prefers a stored language over the browser language', () => {
    localStorage.setItem(STORAGE_KEY, 'de');
    expect(createService(['fr-FR']).lang()).toBe('de');
  });

  it('ignores an unknown stored language', () => {
    localStorage.setItem(STORAGE_KEY, 'xx');
    expect(createService(['fr-FR']).lang()).toBe('fr');
  });

  it('stores an explicit choice and clears it again for auto', () => {
    const service = createService(['de-DE']);

    service.setPreference('fr');
    expect(service.lang()).toBe('fr');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('fr');

    service.setPreference('auto');
    expect(service.lang()).toBe('de');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('keeps the document language in sync', () => {
    const service = createService(['en-US']);
    service.setPreference('fr');
    TestBed.tick();
    expect(TestBed.inject(DOCUMENT).documentElement.getAttribute('lang')).toBe('fr');
  });

  it('translates with placeholders', () => {
    const service = createService(['en-GB']);
    expect(service.t('warnings.noneForRegion', { region: 'Hesse' })).toBe(
      'No current warnings for your region (Hesse).',
    );
  });

  it('has a translation for every key in every language', () => {
    const keys = Object.keys(LANGUAGES.en.translations);
    for (const { translations } of Object.values(LANGUAGES)) {
      for (const key of keys) {
        expect(translations[key as keyof typeof translations], key).toBeTruthy();
      }
    }
  });
});

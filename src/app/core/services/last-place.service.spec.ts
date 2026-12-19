import { TestBed } from '@angular/core/testing';
import { Location } from '../models/location.models';
import { LAST_PLACE_TTL_MS, LastPlaceService } from './last-place.service';

const PARIS: Location = { lat: 48.85, lon: 2.35, displayName: 'Paris, France' };
const PARIS_URL = '/places/@48.85,2.35';

describe('LastPlaceService', () => {
  let service: LastPlaceService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LastPlaceService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('goes home when nothing is remembered', () => {
    expect(service.logoTarget('/account')).toEqual({ url: '/' });
  });

  it('returns to the last place shortly after leaving it', () => {
    service.remember(PARIS_URL, PARIS);
    service.leave();
    vi.advanceTimersByTime(LAST_PLACE_TTL_MS - 1000);

    expect(service.logoTarget('/account')).toEqual({ url: PARIS_URL, location: PARIS });
  });

  it('keeps the place across several logo clicks from other pages', () => {
    service.remember(PARIS_URL, PARIS);
    service.leave();

    service.logoTarget('/account');
    expect(service.logoTarget('/about').url).toBe(PARIS_URL);
  });

  it('goes home and forgets the place once the time is up', () => {
    service.remember(PARIS_URL, PARIS);
    service.leave();
    vi.advanceTimersByTime(LAST_PLACE_TTL_MS);

    expect(service.logoTarget('/account')).toEqual({ url: '/' });
  });

  it('goes home and clears the cache when clicked on the place page itself', () => {
    service.remember(PARIS_URL, PARIS);

    expect(service.logoTarget(PARIS_URL)).toEqual({ url: '/' });
    expect(service.logoTarget('/account')).toEqual({ url: '/' });
  });

  it('starts the timer only when leaving, not while the place is shown', () => {
    service.remember(PARIS_URL, PARIS);
    vi.advanceTimersByTime(LAST_PLACE_TTL_MS * 2);
    service.leave();

    expect(service.logoTarget('/account').url).toBe(PARIS_URL);
  });

  it('restarts the timer when the place is visited again', () => {
    service.remember(PARIS_URL, PARIS);
    service.leave();
    vi.advanceTimersByTime(LAST_PLACE_TTL_MS - 1000);
    service.remember(PARIS_URL, PARIS);
    service.leave();
    vi.advanceTimersByTime(LAST_PLACE_TTL_MS - 1000);

    expect(service.logoTarget('/account').url).toBe(PARIS_URL);
  });

  it('forgets the place after clear', () => {
    service.remember(PARIS_URL, PARIS);
    service.leave();
    service.clear();

    expect(service.logoTarget('/account')).toEqual({ url: '/' });
  });
});

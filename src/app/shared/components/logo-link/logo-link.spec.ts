import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Location } from '../../../core/models/location.models';
import { LastPlaceService } from '../../../core/services/last-place.service';
import { LogoLink } from './logo-link';

const PARIS: Location = { lat: 48.85, lon: 2.35, displayName: 'Paris, France' };
const PARIS_URL = '/places/@48.85,2.35';

describe('LogoLink', () => {
  let anchor: HTMLAnchorElement;
  let navigate: ReturnType<typeof vi.spyOn>;
  let lastPlace: LastPlaceService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LogoLink);
    fixture.detectChanges();
    anchor = fixture.nativeElement.querySelector('a');
    lastPlace = TestBed.inject(LastPlaceService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  function click(init: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    anchor.dispatchEvent(event);
    return event;
  }

  it('goes home when nothing is cached', () => {
    const event = click();

    expect(event.defaultPrevented).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/', {});
  });

  it('returns to the cached place and carries its location', () => {
    lastPlace.remember(PARIS_URL, PARIS);
    lastPlace.leave();

    click();

    expect(navigate).toHaveBeenCalledWith(PARIS_URL, { state: { location: PARIS } });
  });

  it('leaves ctrl clicks to the browser', () => {
    const event = click({ ctrlKey: true });

    expect(event.defaultPrevented).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});

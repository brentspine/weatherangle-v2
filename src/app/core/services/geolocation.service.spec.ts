import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { GeolocationService } from './geolocation.service';

type PositionCallback = (position: GeolocationPosition) => void;
type ErrorCallback = (error: GeolocationPositionError) => void;

interface FakeNavigatorOptions {
  geolocation?: boolean;
  permission?: PermissionState | 'throws' | 'missing';
  result?: { lat: number; lon: number } | { errorCode: number };
}

function setup({ geolocation = true, permission = 'prompt', result }: FakeNavigatorOptions = {}) {
  const getCurrentPosition = vi.fn((success: PositionCallback, failure: ErrorCallback) => {
    if (!result) return;
    if ('errorCode' in result) {
      failure({ code: result.errorCode, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    } else {
      success({ coords: { latitude: result.lat, longitude: result.lon } } as GeolocationPosition);
    }
  });

  const permissions =
    permission === 'missing'
      ? undefined
      : {
          query: vi.fn(() =>
            permission === 'throws'
              ? Promise.reject(new Error('unsupported'))
              : Promise.resolve({ state: permission, onchange: null }),
          ),
        };

  const navigator = {
    geolocation: geolocation ? { getCurrentPosition } : undefined,
    permissions,
  };

  TestBed.configureTestingModule({
    providers: [{ provide: DOCUMENT, useValue: { defaultView: { navigator } } }],
  });

  return { service: TestBed.inject(GeolocationService), getCurrentPosition };
}

// Lässt die Promise der Permissions API auflösen
const flush = () => new Promise((resolve) => setTimeout(resolve));

describe('GeolocationService', () => {
  it('reports unavailable without the Geolocation API', async () => {
    const { service } = setup({ geolocation: false });

    expect(service.permission()).toBe('unavailable');
    expect(service.available()).toBe(false);
    expect(await firstValueFrom(service.locate())).toBeNull();
  });

  it('takes the permission state from the Permissions API', async () => {
    const { service } = setup({ permission: 'denied' });
    await flush();

    expect(service.permission()).toBe('denied');
    expect(service.available()).toBe(false);
  });

  it('stays at prompt when the Permissions API fails', async () => {
    const { service } = setup({ permission: 'throws' });
    await flush();

    expect(service.permission()).toBe('prompt');
    expect(service.available()).toBe(true);
  });

  it('returns the coordinates and marks the permission as granted', async () => {
    const { service } = setup({ result: { lat: 50.1, lon: 8.7 } });

    expect(await firstValueFrom(service.locate())).toEqual({ lat: 50.1, lon: 8.7 });
    expect(service.permission()).toBe('granted');
  });

  it('returns null and marks the permission as denied when the user refuses', async () => {
    const { service } = setup({ result: { errorCode: 1 } });

    expect(await firstValueFrom(service.locate())).toBeNull();
    expect(service.permission()).toBe('denied');
  });

  it('returns null on a timeout without changing the permission', async () => {
    const { service } = setup({ result: { errorCode: 3 } });

    expect(await firstValueFrom(service.locate())).toBeNull();
    expect(service.permission()).toBe('prompt');
  });

  it('locateIfGranted never prompts when permission is not granted yet', async () => {
    const { service, getCurrentPosition } = setup({ permission: 'prompt' });

    expect(await firstValueFrom(service.locateIfGranted())).toBeNull();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('locateIfGranted locates when permission is granted', async () => {
    const { service } = setup({ permission: 'granted', result: { lat: 1, lon: 2 } });

    expect(await firstValueFrom(service.locateIfGranted())).toEqual({ lat: 1, lon: 2 });
  });

  it('locateIfGranted returns null without the Permissions API', async () => {
    const { service, getCurrentPosition } = setup({ permission: 'missing' });

    expect(await firstValueFrom(service.locateIfGranted())).toBeNull();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });
});

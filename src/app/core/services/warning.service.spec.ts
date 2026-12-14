import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { WarningService } from './warning.service';
import { environment } from '../../../environments/environment';
import { WarningResponse } from '../models/warning.models';

describe('WarningService', () => {
  let service: WarningService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WarningService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should request warnings for the given coordinates', () => {
    const mockResponse: WarningResponse = {
      status: 'FRESH',
      region: { name: 'Berlin', countryCode: 'DE', lat: 52.52, lon: 13.41 },
      provider: 'openweathermap',
      fetchedAt: '2026-12-14T12:00:00Z',
      attribution: 'Warning data provided by OpenWeather',
      warnings: [],
    };

    service.getWarnings(52.52, 13.41).subscribe((response) => {
      expect(response.status).toBe('FRESH');
      expect(response.region?.name).toBe('Berlin');
    });

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/weather/warnings`,
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('lat')).toBe('52.52');
    expect(req.request.params.get('lon')).toBe('13.41');
    req.flush(mockResponse);
  });
});

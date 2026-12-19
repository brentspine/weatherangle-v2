import { Observable, Subject, of, throwError } from 'rxjs';
import { cachedRequest } from './cached-request';
import { TtlCache } from './ttl-cache';

describe('cachedRequest', () => {
  let cache: TtlCache<string, Observable<number>>;

  beforeEach(() => {
    cache = new TtlCache(1000);
  });

  it('loads once and replays the value to later callers', () => {
    const load = vi.fn(() => of(42));
    const values: number[] = [];

    cachedRequest(cache, 'a', load).subscribe((v) => values.push(v));
    cachedRequest(cache, 'a', load).subscribe((v) => values.push(v));

    expect(load).toHaveBeenCalledTimes(1);
    expect(values).toEqual([42, 42]);
  });

  it('shares one request between concurrent callers', () => {
    const source = new Subject<number>();
    const load = vi.fn(() => source.asObservable());
    const values: number[] = [];

    cachedRequest(cache, 'a', load).subscribe((v) => values.push(v));
    cachedRequest(cache, 'a', load).subscribe((v) => values.push(v));
    source.next(7);

    expect(load).toHaveBeenCalledTimes(1);
    expect(values).toEqual([7, 7]);
  });

  it('does not cache errors, so a retry loads again', () => {
    const load = vi
      .fn<() => Observable<number>>()
      .mockReturnValueOnce(throwError(() => new Error('down')))
      .mockReturnValueOnce(of(1));

    cachedRequest(cache, 'a', load).subscribe({ error: () => undefined });
    const values: number[] = [];
    cachedRequest(cache, 'a', load).subscribe((v) => values.push(v));

    expect(load).toHaveBeenCalledTimes(2);
    expect(values).toEqual([1]);
  });
});

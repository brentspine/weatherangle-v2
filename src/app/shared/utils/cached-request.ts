import { Observable, catchError, shareReplay, throwError } from 'rxjs';
import { TtlCache } from './ttl-cache';

// Speichert das Observable statt des Werts, damit gleichzeitige Aufrufer sich eine Anfrage teilen.
// Fehler werden nicht gecacht, sonst bliebe ein "Erneut versuchen" bis zum Ablauf wirkungslos
export function cachedRequest<K, V>(
  cache: TtlCache<K, Observable<V>>,
  key: K,
  load: () => Observable<V>,
): Observable<V> {
  const cached = cache.get(key);
  if (cached) return cached;

  const request$: Observable<V> = load().pipe(
    catchError((err) => {
      if (cache.get(key) === request$) cache.delete(key);
      return throwError(() => err);
    }),
    shareReplay({ bufferSize: 1, refCount: false }),
  );
  cache.set(key, request$);
  return request$;
}

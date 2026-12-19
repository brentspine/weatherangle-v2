import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgbTypeahead, NgbTypeaheadSelectItemEvent } from '@ng-bootstrap/ng-bootstrap';
import {
  OperatorFunction,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  merge,
  of,
  Subject,
  switchMap,
} from 'rxjs';
import { Location } from '../../../core/models/location.models';
import { AuthService } from '../../../core/services/auth.service';
import { CurrentLocationService } from '../../../core/services/current-location.service';
import { I18nService } from '../../../core/services/i18n.service';
import { LocationService } from '../../../core/services/location.service';
import { SurpriseLocationService } from '../../../core/services/surprise-location.service';
import { LogoLink } from '../logo-link/logo-link';

// Neben echten Suchtreffern gibt es zwei Aktionen, die bei leerem Suchfeld angeboten werden
type SearchItem = { kind: 'place'; location: Location } | { kind: 'locate' } | { kind: 'surprise' };

const LOCATE_ITEM: SearchItem = { kind: 'locate' };
const SURPRISE_ITEM: SearchItem = { kind: 'surprise' };

@Component({
  selector: 'app-header',
  imports: [RouterLink, FormsModule, NgbTypeahead, LogoLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private readonly authService = inject(AuthService);
  private readonly locationService = inject(LocationService);
  private readonly surpriseLocationService = inject(SurpriseLocationService);
  private readonly currentLocationService = inject(CurrentLocationService);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  protected readonly i18n = inject(I18nService);
  protected readonly isAuthenticated = this.authService.isAuthenticated;
  protected readonly menuOpen = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly locating = this.currentLocationService.locating;

  private readonly typeahead = viewChild.required(NgbTypeahead);
  // Fokus oder Klick ins Suchfeld öffnet die Liste sofort, ohne Debounce
  private readonly openRequests = new Subject<string>();

  protected readonly search: OperatorFunction<string, readonly SearchItem[]> = (text$) =>
    merge(text$.pipe(debounceTime(500), distinctUntilChanged()), this.openRequests).pipe(
      switchMap((term) => {
        const query = term.trim();
        if (query.length === 0) {
          return of(this.actionItems());
        }
        if (query.length < 2) {
          return of([]);
        }
        return this.locationService.search({ query }).pipe(
          map((locations): SearchItem[] =>
            locations.length === 0
              ? [SURPRISE_ITEM]
              : locations.map((location) => ({ kind: 'place', location })),
          ),
          catchError(() => of([SURPRISE_ITEM])),
        );
      }),
    );

  protected readonly inputFormatter = (item: SearchItem | string): string =>
    typeof item === 'string' ? item : this.itemLabel(item);

  // Arrow-Funktion, da sie als resultFormatter ohne this-Bindung übergeben wird
  protected readonly itemLabel = (item: SearchItem): string => {
    switch (item.kind) {
      case 'place':
        return item.location.displayName;
      case 'locate':
        return this.i18n.t('header.myLocation');
      case 'surprise':
        return this.i18n.t('header.surpriseMe');
    }
  };

  protected onSearchOpen(value: string): void {
    if (!this.typeahead().isPopupOpen()) {
      this.openRequests.next(value);
    }
  }

  protected onSelectLocation(event: NgbTypeaheadSelectItemEvent<SearchItem>): void {
    event.preventDefault();
    this.searchTerm.set('');
    const item = event.item;

    switch (item.kind) {
      case 'locate':
        this.currentLocationService.goToCurrentLocation();
        return;
      case 'surprise': {
        const { lat, lon } = this.surpriseLocationService.getRandomLocation();
        this.router.navigate(['/places', `@${lat},${lon}`]);
        return;
      }
      case 'place':
        this.router.navigate(['/places', `@${item.location.lat},${item.location.lon}`], {
          state: { location: item.location },
        });
    }
  }

  private actionItems(): SearchItem[] {
    return this.currentLocationService.available() ? [LOCATE_ITEM, SURPRISE_ITEM] : [SURPRISE_ITEM];
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected onLogout(): void {
    this.menuOpen.set(false);
    this.authService.logout();
    this.router.navigateByUrl('/');
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen() && !this.elementRef.nativeElement.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }
}

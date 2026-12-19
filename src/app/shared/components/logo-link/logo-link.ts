import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LastPlaceService } from '../../../core/services/last-place.service';

@Component({
  selector: 'app-logo-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logo-link.html',
  styleUrl: './logo-link.scss',
})
export class LogoLink {
  private readonly router = inject(Router);
  private readonly lastPlace = inject(LastPlaceService);

  // header: links in der Kopfzeile, auth: zentriert über dem Anmeldeformular
  readonly variant = input<'header' | 'auth'>('header');

  protected onClick(event: MouseEvent): void {
    // Neuer Tab oder Fenster: dem Browser den normalen Link auf die Startseite überlassen
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();

    const target = this.lastPlace.logoTarget(this.router.url);
    this.router.navigateByUrl(
      target.url,
      target.location ? { state: { location: target.location } } : {},
    );
  }
}

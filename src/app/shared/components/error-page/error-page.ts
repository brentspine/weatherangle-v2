import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-error-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './error-page.html',
  styleUrl: './error-page.scss',
})
export class ErrorPage {
  protected readonly i18n = inject(I18nService);

  readonly code = input.required<number>();
  readonly title = input.required<string>();
  readonly message = input<string>();

  protected get imagePath(): string {
    return `/images/httpcode/${this.code()}.avif`;
  }
}

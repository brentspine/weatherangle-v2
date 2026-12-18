import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { ErrorPage } from '../../shared/components/error-page/error-page';
import { Header } from '../../shared/components/header/header';

@Component({
  selector: 'app-not-found',
  imports: [Header, ErrorPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './not-found.html',
})
export class NotFound {
  protected readonly i18n = inject(I18nService);
}

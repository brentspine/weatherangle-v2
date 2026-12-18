import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isLanguage } from '../../../core/i18n/languages';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  protected readonly i18n = inject(I18nService);

  protected onLanguageChange(value: string): void {
    this.i18n.setPreference(isLanguage(value) ? value : 'auto');
  }
}

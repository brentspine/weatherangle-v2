import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LogoLink } from '../logo-link/logo-link';
import { BackgroundService } from '../../../core/services/background-service';

@Component({
  selector: 'app-auth-layout',
  imports: [LogoLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  readonly title = input.required<string>();
  readonly subtitle = input('');

  constructor() {
    inject(BackgroundService).setAuthBackground();
  }
}

import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

// Eine Zeile in der Einstellungsliste: Beschriftung und Hinweis links, das Steuerelement wird hineinprojiziert.
// Neue Einstellungen brauchen so nur einen weiteren <app-setting-row> Block im Template.
@Component({
  selector: 'app-setting-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './setting-row.html',
  styleUrl: './setting-row.scss',
  host: {
    role: 'group',
    '[attr.aria-labelledby]': 'labelId',
    '[attr.aria-describedby]': 'hint() ? hintId : null',
    '[class.setting-row--stacked]': 'stacked()',
  },
})
export class SettingRow {
  readonly label = input.required<string>();
  readonly hint = input<string>();
  // Breite Steuerelemente (z.B. Segmente) unter statt neben die Beschriftung setzen
  readonly stacked = input(false);

  protected readonly labelId = `setting-label-${nextId}`;
  protected readonly hintId = `setting-hint-${nextId++}`;
}

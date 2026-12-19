import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { SettingsService } from '../../../core/services/settings.service';
import { MetricUnit, MetricValuePipe } from '../../pipes/metric-value.pipe';

export interface MetricItem {
  icon: string;
  value: number | string | Date | undefined;
  unit: MetricUnit;
  label: string;
  // Kurze Erklärung, erscheint als Tooltip
  hint?: string;
}

@Component({
  selector: 'app-metric-grid',
  imports: [MetricValuePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './metric-grid.html',
  styleUrl: './metric-grid.scss',
})
export class MetricGrid {
  readonly metrics = input<MetricItem[]>([]);

  protected readonly units = inject(SettingsService).unitSystem;
}

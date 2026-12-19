import { Pipe, PipeTransform } from '@angular/core';
import { formatMetric, MetricUnit, UnitSystem } from '../utils/units.util';

export type { MetricUnit } from '../utils/units.util';

// Reine Pipe: das Einheitensystem kommt als Argument, damit ein Wechsel neu rendert
@Pipe({ name: 'metricValue' })
export class MetricValuePipe implements PipeTransform {
  transform(
    value: number | string | Date | undefined | null,
    unit: MetricUnit,
    system: UnitSystem = 'metric',
  ): string {
    return formatMetric(value, unit, system);
  }
}

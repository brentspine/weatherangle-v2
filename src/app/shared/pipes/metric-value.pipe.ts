import { Pipe, PipeTransform } from '@angular/core';

export type MetricUnit =
  | 'time'
  | 'durationSeconds'
  | 'kmh'
  | 'mm'
  | 'cm'
  | 'percent'
  | 'index'
  | 'celsius'
  | 'hPa'
  | 'km'
  | 'mjm2'
  | 'hours'
  | 'text';

@Pipe({ name: 'metricValue' })
export class MetricValuePipe implements PipeTransform {
  transform(value: number | string | Date | undefined | null, unit: MetricUnit): string {
    if (value === undefined || value === null) {
      return '–';
    }

    switch (unit) {
      case 'time':
        return this.formatTime(new Date(value));
      case 'durationSeconds':
        return this.formatDuration(Number(value));
      case 'kmh':
        return `${this.round(value)} km/h`;
      case 'mm':
        return `${this.roundTo(value, 1)} mm`;
      case 'cm':
        return `${this.roundTo(value, 1)} cm`;
      case 'percent':
        return `${this.round(value)} %`;
      case 'celsius':
        return `${this.round(value)}°`;
      case 'index':
        return `${this.round(value)}`;
      case 'hPa':
        return `${this.round(value)} hPa`;
      case 'km':
        // Sichtweite kommt in Metern
        return `${this.roundTo(Number(value) / 1000, 1)} km`;
      case 'mjm2':
        return `${this.roundTo(value, 1)} MJ/m²`;
      case 'hours':
        return `${this.round(value)} h`;
      case 'text':
        return String(value);
    }
  }

  private formatTime(date: Date): string {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  }

  private formatDuration(seconds: number): string {
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
  }

  private round(value: number | string | Date): number {
    // + 0 verhindert die Ausgabe von "-0"
    return Math.round(Number(value)) + 0;
  }

  private roundTo(value: number | string | Date, decimals: number): number {
    const factor = 10 ** decimals;
    return Math.round(Number(value) * factor) / factor + 0;
  }
}

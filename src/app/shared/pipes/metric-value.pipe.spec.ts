import { MetricValuePipe } from './metric-value.pipe';

describe('MetricValuePipe', () => {
  const pipe = new MetricValuePipe();

  it('formats a time value', () => {
    expect(pipe.transform(new Date('2026-07-13T06:05:00'), 'time')).toBe('06:05');
  });

  it('formats a duration in seconds as hours and minutes', () => {
    expect(pipe.transform(3661 * 4, 'durationSeconds')).toBe('4h 4m');
  });

  it('formats kmh, mm, percent, celsius, index units', () => {
    expect(pipe.transform(12.4, 'kmh')).toBe('12 km/h');
    expect(pipe.transform(5.64, 'mm')).toBe('5.6 mm');
    expect(pipe.transform(40, 'percent')).toBe('40 %');
    expect(pipe.transform(18.2, 'celsius')).toBe('18°');
    expect(pipe.transform(7, 'index')).toBe('7');
  });

  it('formats hPa, km, cm, mjm2, hours and text units', () => {
    expect(pipe.transform(1013.4, 'hPa')).toBe('1013 hPa');
    expect(pipe.transform(24140, 'km')).toBe('24.1 km');
    expect(pipe.transform(1.26, 'cm')).toBe('1.3 cm');
    expect(pipe.transform(8.04, 'mjm2')).toBe('8 MJ/m²');
    expect(pipe.transform(3, 'hours')).toBe('3 h');
    expect(pipe.transform('NW', 'text')).toBe('NW');
  });

  it('never renders negative zero', () => {
    expect(pipe.transform(-0.3, 'celsius')).toBe('0°');
  });

  it('renders a dash for missing values', () => {
    expect(pipe.transform(undefined, 'celsius')).toBe('–');
  });
});

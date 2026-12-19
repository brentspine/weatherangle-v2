import { defaultUnitSystem, formatMeasure, formatMetric, speedUnitLabel } from './units.util';

describe('units.util', () => {
  describe('formatMetric', () => {
    it('keeps metric output unchanged by default', () => {
      expect(formatMetric(18.2, 'celsius')).toBe('18°');
      expect(formatMetric(12.4, 'kmh')).toBe('12 km/h');
      expect(formatMetric(5.64, 'mm')).toBe('5.6 mm');
    });

    it('converts to imperial units', () => {
      expect(formatMetric(20, 'celsius', 'imperial')).toBe('68°');
      expect(formatMetric(100, 'kmh', 'imperial')).toBe('62 mph');
      expect(formatMetric(25.4, 'mm', 'imperial')).toBe('1 in');
      expect(formatMetric(10, 'cm', 'imperial')).toBe('3.9 in');
      expect(formatMetric(1013.25, 'hPa', 'imperial')).toBe('29.92 inHg');
      expect(formatMetric(16093.44, 'km', 'imperial')).toBe('10 mi');
    });

    it('leaves unit free values alone in imperial mode', () => {
      expect(formatMetric(40, 'percent', 'imperial')).toBe('40 %');
      expect(formatMetric(7, 'index', 'imperial')).toBe('7');
    });

    it('never renders negative zero after conversion', () => {
      expect(formatMetric(-17.9, 'celsius', 'imperial')).toBe('0°');
    });
  });

  describe('formatMeasure', () => {
    const plain = (n: number) => String(n);

    it('converts temperature differences without the offset', () => {
      expect(formatMeasure(5, 'tempDelta', 'imperial', plain)).toBe('9°');
      expect(formatMeasure(5, 'temp', 'imperial', plain)).toBe('41°');
    });

    it('adds the unit for speeds and amounts', () => {
      expect(formatMeasure(80, 'speed', 'metric', plain)).toBe('80 km/h');
      expect(formatMeasure(80, 'speed', 'imperial', plain)).toBe('50 mph');
      expect(formatMeasure(3, 'cm', 'metric', plain)).toBe('3 cm');
      expect(formatMeasure(12, 'pressure', 'metric', plain)).toBe('12 hPa');
    });
  });

  it('labels the speed unit', () => {
    expect(speedUnitLabel('metric')).toBe('km/h');
    expect(speedUnitLabel('imperial')).toBe('mph');
  });

  it('guesses imperial from a US, Liberian or Myanmar time zone', () => {
    expect(defaultUnitSystem('America/New_York')).toBe('imperial');
    expect(defaultUnitSystem('America/Indiana/Indianapolis')).toBe('imperial');
    expect(defaultUnitSystem('Pacific/Honolulu')).toBe('imperial');
    expect(defaultUnitSystem('Africa/Monrovia')).toBe('imperial');
    expect(defaultUnitSystem('Asia/Yangon')).toBe('imperial');
  });

  it('prefers the time zone over the language', () => {
    expect(defaultUnitSystem('Europe/Berlin', ['en-US'])).toBe('metric');
    expect(defaultUnitSystem('America/Toronto', ['en-US'])).toBe('metric');
    expect(defaultUnitSystem('America/Chicago', ['de-DE'])).toBe('imperial');
  });

  it('falls back to the language region without a time zone', () => {
    expect(defaultUnitSystem(undefined, ['en-US', 'de'])).toBe('imperial');
    expect(defaultUnitSystem(null, ['en-GB'])).toBe('metric');
    expect(defaultUnitSystem(undefined, ['de'])).toBe('metric');
    expect(defaultUnitSystem(undefined, [])).toBe('metric');
  });
});

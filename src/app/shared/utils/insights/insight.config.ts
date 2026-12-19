// Alle Schwellwerte und Gewichte an einer Stelle, damit man sie leicht nachjustieren kann
export const INSIGHT_CONFIG = {
  selection: {
    maxFacts: 4,
    minFactsBeforeFiller: 2,
    maxItemsForFunFact: 5,
  },
  greeting: {
    morningFrom: 5,
    afternoonFrom: 12,
    eveningFrom: 18,
    nightFrom: 23,
  },
  /** Ab dieser Ortszeit wird beim heutigen Tag auch auf morgen geschaut */
  lateFrom: 18,
  /** Obergrenzen der Temperaturbänder für die Tageshöchsttemperatur */
  temperatureBands: [
    { max: -5, band: 'bitter' },
    { max: 0, band: 'freezing' },
    { max: 8, band: 'cold' },
    { max: 15, band: 'cool' },
    { max: 22, band: 'mild' },
    { max: 28, band: 'warm' },
    { max: 33, band: 'hot' },
    { max: Infinity, band: 'veryHot' },
  ],
  scores: {
    snow: 100,
    warnings: 95,
    frost: 90,
    fog: 85,
    frostNight: 75,
    rain: 70,
    tomorrowPreview: 60,
    windBase: 50,
    windMax: 85,
    uvBase: 45,
    uvMax: 70,
    airQualityPoor: 65,
    airQualityVeryPoor: 88,
    pollen: 80,
    yesterday: 40,
    dry: 35,
    localTime: 30,
    swing: 25,
    filler: 10,
  },
  snow: {
    /** cm, darunter nur "ein paar Flocken" */
    lightTotal: 0.5,
  },
  frost: {
    maxTemperature: 0,
    blackIceTemperature: 1,
    /** mm Niederschlag in den Stunden davor, ab dem Glätte droht */
    blackIcePrecipitation: 0.2,
    blackIceLookbackHours: 6,
    commuteHours: [5, 6, 7, 8, 9, 16, 17, 18, 19],
    /** Bis zu dieser Stunde am nächsten Morgen zählt "die Nacht" */
    nightUntilHour: 9,
  },
  fog: {
    /** Meter */
    maxVisibility: 1000,
    fromHour: 5,
    untilHour: 22,
  },
  rain: {
    minPrecipitation: 0.1,
    minProbability: 50,
    /** Kleine Mengen zählen nur, wenn die Wahrscheinlichkeit nicht dagegen spricht */
    minProbabilityWithPrecipitation: 30,
    /** Ab so vielen nassen Stunden heißt es "fast den ganzen Tag" */
    allDayHours: 14,
    /** Anteil nasser Stunden im Zeitfenster, darunter heißt es "immer wieder" */
    minWetShare: 0.6,
    lookaheadHours: 48,
  },
  wind: {
    minGusts: 50,
    stormGusts: 75,
    maxScoreAt: 90,
  },
  uv: {
    minIndex: 6,
    veryHighIndex: 8,
    /** Danach lohnt sich der UV Hinweis für heute nicht mehr */
    peakPassedHour: 15,
  },
  swing: {
    minDifference: 12,
  },
  /** Europäischer Luftqualitätsindex (EAQI), Bänder der EEA: ab 60 schlecht, ab 80 sehr schlecht */
  airQuality: {
    poor: 60,
    veryPoor: 80,
  },
  yesterday: {
    fromHour: 5,
    untilHour: 12,
    minDifference: 3,
  },
  localTime: {
    minOffsetDifferenceMinutes: 180,
  },
  funFacts: {
    minShiftMinutes: 1,
    sunnyHours: 6,
    minRangeDays: 5,
    rangeMargin: 1,
    windChillDifference: 4,
    /** Meter */
    minSnowDepth: 0.05,
    muggyDewPoint: 18,
    pressureDrop: 6,
    pressureWindowHours: 12,
    clearNightCloudCover: 20,
    clearNightHour: 22,
  },
} as const;

export type TemperatureBand = (typeof INSIGHT_CONFIG.temperatureBands)[number]['band'];

import { PollenType } from '../../../core/models/air-quality.models';
import { TranslationKey } from '../../../core/services/i18n.service';

export const POLLEN_NAME_KEY: Record<PollenType, TranslationKey> = {
  ALDER: 'pollen.type.alder',
  BIRCH: 'pollen.type.birch',
  GRASS: 'pollen.type.grass',
  MUGWORT: 'pollen.type.mugwort',
  OLIVE: 'pollen.type.olive',
  RAGWEED: 'pollen.type.ragweed',
};

import hiDict from '../data/i18n/hi.json';
import type { LangCode } from './strings';
import type { RegionId } from '../types/anatomy';

interface HiBundle {
  layers: Record<string, string>;
  presets: Record<string, string>;
  categories: Record<string, string>;
  regions: Record<string, string>;
  strength: Record<string, string>;
  ui: Record<string, string>;
  structures: Record<string, { name: string; summary?: string; whatItDoes?: string }>;
  exercises: Record<string, string>;
}

const hi = hiDict as HiBundle;

export function getStructureTitle(id: string, fallbackName: string, lang: LangCode): string {
  if (lang === 'en') return fallbackName;
  return hi.structures[id]?.name ?? fallbackName;
}

export function getStructureSummary(id: string, fallbackSummary: string, lang: LangCode): string {
  if (lang === 'en') return fallbackSummary;
  return hi.structures[id]?.summary ?? fallbackSummary;
}

export function getStructureWhatItDoes(id: string, fallbackText: string, lang: LangCode): string {
  if (lang === 'en') return fallbackText;
  return hi.structures[id]?.whatItDoes ?? fallbackText;
}

export function getExerciseTitle(id: string, fallbackName: string, lang: LangCode): string {
  if (lang === 'en') return fallbackName;
  return hi.exercises[id] ?? fallbackName;
}

export function getCategoryLabel(cat: string, lang: LangCode): string {
  if (lang === 'en') return cat.toUpperCase();
  return hi.categories[cat] ?? cat;
}

export function getRegionLabel(region: RegionId | string, lang: LangCode): string {
  if (lang === 'en') return region.toUpperCase();
  return hi.regions[region] ?? region;
}

export function getLayerLabel(key: string, fallback: string, lang: LangCode): string {
  if (lang === 'en') return fallback;
  return hi.layers[key] ?? fallback;
}

export function getPresetLabel(key: 'athletic' | 'deepCore' | 'jointsLab' | 'all', fallback: string, lang: LangCode): string {
  if (lang === 'en') return fallback;
  return hi.presets[key] ?? fallback;
}

export function getStrengthLabel(strength: string, lang: LangCode): string {
  if (lang === 'en') return `${strength} evidence`;
  return hi.strength[strength] ?? `${strength} evidence`;
}

export function getHiUiString(key: string, fallback: string, lang: LangCode): string {
  if (lang === 'en') return fallback;
  return hi.ui[key] ?? fallback;
}

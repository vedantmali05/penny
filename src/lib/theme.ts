export type ThemeId = 'copper-plum' | 'soft-indigo' | 'rose-quartz' | 'ocean-midnight';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  description: string;
  /** Primary color swatch for UI display */
  primaryLight: string;   // OKLCH string
  primaryDark: string;
  /** Background color for the preview card wrapper */
  bgLight: string;
  bgDark: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'copper-plum',
    name: 'Copper Warmth',
    description: 'Warm amber-copper & deep aubergine',
    primaryLight: 'oklch(0.62 0.16 47)',
    primaryDark:  'oklch(0.72 0.17 47)',
    bgLight: 'oklch(0.972 0.014 76)',
    bgDark:  'oklch(0.148 0.025 315)',
  },
  {
    id: 'soft-indigo',
    name: 'Soft Indigo',
    description: 'Periwinkle-violet & deep indigo night',
    primaryLight: 'oklch(0.55 0.16 265)',
    primaryDark:  'oklch(0.68 0.16 265)',
    bgLight: 'oklch(0.975 0.008 265)',
    bgDark:  'oklch(0.14 0.022 265)',
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    description: 'Dusty rose & warm graphite dark',
    primaryLight: 'oklch(0.60 0.18 10)',
    primaryDark:  'oklch(0.68 0.18 10)',
    bgLight: 'oklch(0.975 0.012 10)',
    bgDark:  'oklch(0.14 0.015 25)',
  },
  {
    id: 'ocean-midnight',
    name: 'Ocean Midnight',
    description: 'Deep ocean teal & midnight navy',
    primaryLight: 'oklch(0.50 0.14 195)',
    primaryDark:  'oklch(0.62 0.15 195)',
    bgLight: 'oklch(0.974 0.012 195)',
    bgDark:  'oklch(0.12 0.025 225)',
  },
];

const STORAGE_KEY = 'penny_theme';
const DEFAULT_THEME: ThemeId = 'copper-plum';

export function getStoredTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (stored && THEMES.some((t) => t.id === stored)) return stored;
  } catch {}
  return DEFAULT_THEME;
}

export function applyTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch {}
}

export function initTheme(): void {
  applyTheme(getStoredTheme());
}

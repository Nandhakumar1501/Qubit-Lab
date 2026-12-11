export type ThemeChoice = 'system' | 'light' | 'dark' | 'high-contrast' | 'inverted';
export type ResolvedTheme = 'light' | 'dark' | 'high-contrast' | 'inverted';

export interface AppearancePreferences {
  theme: ThemeChoice;
  reducedMotion: boolean;
}

export const PREFS_STORAGE_KEY = 'qubit-lab:prefs:v1';

export const THEME_OPTIONS: Array<{
  id: ThemeChoice;
  label: string;
  description: string;
}> = [
  { id: 'system', label: 'System', description: 'Follow OS light or dark preference' },
  { id: 'light', label: 'Light', description: 'Warm off-white surface, cobalt accents' },
  { id: 'dark', label: 'Dark', description: 'Deep neutral surfaces, soft blue accents' },
  {
    id: 'high-contrast',
    label: 'High Contrast',
    description: 'Strong boundaries and maximum contrast',
  },
  {
    id: 'inverted',
    label: 'Inverted Colors',
    description: 'Reverse-luminance palette with amber & cyan accents',
  },
];

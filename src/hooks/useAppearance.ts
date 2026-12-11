import { useCallback, useEffect, useState } from 'react';
import {
  AppearancePreferences,
  PREFS_STORAGE_KEY,
  ResolvedTheme,
  ThemeChoice,
} from '../types/appearance';

const VALID_THEMES: ThemeChoice[] = ['system', 'light', 'dark', 'high-contrast', 'inverted'];

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getOsReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): ResolvedTheme {
  if (choice === 'system') {
    return systemDark ? 'dark' : 'light';
  }
  return choice;
}

function loadPreferences(): AppearancePreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { theme: 'system', reducedMotion: false };
    const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
    const theme = VALID_THEMES.includes(parsed.theme as ThemeChoice)
      ? (parsed.theme as ThemeChoice)
      : 'system';
    const reducedMotion = Boolean(parsed.reducedMotion);
    return { theme, reducedMotion };
  } catch {
    return { theme: 'system', reducedMotion: false };
  }
}

function savePreferences(prefs: AppearancePreferences): string | null {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    return null;
  } catch {
    return 'Browser storage is unavailable; appearance changes will apply for this session only.';
  }
}

export function useAppearance() {
  const [prefs, setPrefs] = useState<AppearancePreferences>(() => loadPreferences());
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(() => getOsReducedMotion());
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onDarkChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);

    darkMq.addEventListener('change', onDarkChange);
    motionMq.addEventListener('change', onMotionChange);
    return () => {
      darkMq.removeEventListener('change', onDarkChange);
      motionMq.removeEventListener('change', onMotionChange);
    };
  }, []);

  const resolvedTheme = resolveTheme(prefs.theme, systemDark);
  const effectiveReducedMotion = prefs.reducedMotion || osReducedMotion;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-theme-choice', prefs.theme);
    document.documentElement.setAttribute(
      'data-reduced-motion',
      effectiveReducedMotion ? 'true' : 'false'
    );
  }, [resolvedTheme, prefs.theme, effectiveReducedMotion]);

  const setTheme = useCallback((theme: ThemeChoice) => {
    setPrefs((prev) => {
      const next = { ...prev, theme };
      setStorageWarning(savePreferences(next));
      return next;
    });
  }, []);

  const setReducedMotion = useCallback((reducedMotion: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev, reducedMotion };
      setStorageWarning(savePreferences(next));
      return next;
    });
  }, []);

  return {
    themeChoice: prefs.theme,
    resolvedTheme,
    reducedMotionPref: prefs.reducedMotion,
    osReducedMotion,
    effectiveReducedMotion,
    storageWarning,
    setTheme,
    setReducedMotion,
  };
}

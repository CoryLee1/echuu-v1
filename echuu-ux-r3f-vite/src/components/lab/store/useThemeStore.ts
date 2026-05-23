import { useEffect } from 'react';
import { create } from 'zustand';

export type LabTheme = 'night' | 'day';

type ThemeState = {
  theme: LabTheme;
  toggle: () => void;
  set: (next: LabTheme) => void;
};

const STORAGE_KEY = 'echuu-lab-theme';

function readInitial(): LabTheme {
  if (typeof window === 'undefined') return 'day';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'day' || stored === 'night') return stored;
  return 'day';
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: readInitial(),
  toggle: () =>
    set((state) => {
      const next: LabTheme = state.theme === 'night' ? 'day' : 'night';
      if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, next);
      return { theme: next };
    }),
  set: (next) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, next);
    set({ theme: next });
  },
}));

/**
 * Mount once at the top of the lab tree. Mirrors the theme value to the
 * document root via the `data-lab-theme` attribute so tokens.css branches
 * apply without an additional context provider.
 */
export function useApplyLabTheme() {
  const theme = useThemeStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.setAttribute('data-lab-theme', theme);
    return () => {
      // leave the attribute in place; another mount will overwrite it.
    };
  }, [theme]);
}

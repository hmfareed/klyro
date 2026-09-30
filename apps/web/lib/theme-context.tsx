'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isTheme, THEME_STORAGE_KEY } from '@/lib/theme';
import type { ResolvedTheme, Theme } from '@/lib/theme';

export { THEME_STORAGE_KEY };
export type { ResolvedTheme, Theme };
// Backward-compat alias used across existing components
export type ThemeMode = Theme;

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  /** Convenience shorthand for resolvedTheme === 'dark' */
  isDark: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return;
  if (typeof window !== 'undefined' && (window.location.pathname === '/' || window.location.pathname === '')) {
    const root = document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
    return;
  }
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');

  // Initialize from localStorage on mount
  useEffect(() => {
    let stored: unknown = null;
    try {
      stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const nextTheme: Theme = isTheme(stored) ? stored : 'system';
    const nextResolved = nextTheme === 'system' ? systemTheme() : nextTheme;

    setThemeState(nextTheme);
    setResolvedTheme(nextResolved);
    applyTheme(nextResolved);
  }, []);

  // Track system preference changes when theme === 'system'
  useEffect(() => {
    if (theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const next = systemTheme();
      setResolvedTheme(next);
      applyTheme(next);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    const nextResolved = next === 'system' ? systemTheme() : next;
    setThemeState(next);
    setResolvedTheme(nextResolved);
    applyTheme(nextResolved);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable (private mode / blocked cookies) — theme still applies for this session.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark: resolvedTheme === 'dark',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    // Safe fallback when called outside a ThemeProvider (e.g. in tests or SSR)
    return {
      theme: 'system' as Theme,
      resolvedTheme: 'light' as ResolvedTheme,
      isDark: false,
      setTheme: (_: Theme) => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}

/**
 * Theme primitives shared by the server root layout and the client provider.
 *
 * Kept free of 'use client' so app/layout.tsx (a server component) can read
 * THEME_STORAGE_KEY when building the pre-paint script without importing
 * across the server/client module boundary.
 */

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'klyro-theme';

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** Compact IIFE injected before first paint so there is no theme flash. */
export const themeInitScript = `(function(){try{if(window.location.pathname==="/"||window.location.pathname===""){var e=document.documentElement;e.classList.remove("dark");e.style.colorScheme="light";return;}var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY
)});if(t!=="light"&&t!=="dark"&&t!=="system"){t="system";}var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light";}catch(e){}})();`;
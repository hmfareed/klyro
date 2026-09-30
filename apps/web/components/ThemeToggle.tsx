'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  // Sync with persisted preference on mount
  useEffect(() => {
    const stored = localStorage.getItem('klyro-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = stored === 'dark' || (!stored && prefersDark);
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('klyro-theme', next ? 'dark' : 'light');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 rounded-xl transition"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="flex items-center gap-2.5">
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-slate-400" />
        )}
        <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
      </span>
      {/* Pill toggle indicator */}
      <span
        className={`relative inline-flex h-4 w-7 flex-shrink-0 rounded-full border transition-colors duration-200 ${
          isDark ? 'bg-primary border-primary' : 'bg-slate-200 border-slate-200'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform duration-200 ${
            isDark ? 'translate-x-3' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

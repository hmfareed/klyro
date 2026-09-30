'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme-context';
import type { Theme } from '@/lib/theme-context';

const OPTIONS: { value: Theme; label: string; hint: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', hint: 'Always use the light theme.', Icon: Sun },
  { value: 'dark', label: 'Dark', hint: 'Always use the dark theme.', Icon: Moon },
  {
    value: 'system',
    label: 'System',
    hint: 'Match your device setting and follow it as it changes.',
    Icon: Monitor,
  },
];

/** Appearance preferences. Theme is stored per-device in localStorage. */
export function AppearanceSettingsCard() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-xs font-bold">Appearance</h4>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Saved on this device. Currently showing the {resolvedTheme} theme.
        </p>
      </div>

      <div role="radiogroup" aria-label="Theme" className="grid gap-2">
        {OPTIONS.map(({ value, label, hint, Icon }) => {
          const selected = theme === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(value)}
              className={cn(
                'flex items-center gap-3 w-full text-left px-4 py-3 rounded-2xl border transition',
                selected
                  ? 'border-primary bg-primary-soft'
                  : 'border-slate-100 hover:bg-slate-50 hover:border-slate-200'
              )}
            >
              <span
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0',
                  selected ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'
                )}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-900">{label}</span>
                <span className="block text-[11px] text-slate-400">{hint}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

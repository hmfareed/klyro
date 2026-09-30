'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '@/lib/theme-context';
import { cn } from '@/lib/utils';

const OPTIONS: { value: Theme; label: string; hint: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', hint: 'Always use the light theme.', Icon: Sun },
  { value: 'dark', label: 'Dark', hint: 'Always use the dark theme.', Icon: Moon },
  { value: 'system', label: 'System', hint: 'Follow your operating system setting.', Icon: Monitor },
];

export default function AppearanceSettingsPage() {
  const { theme, setTheme } = useTheme();

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-[15px] font-bold text-ink-primary">Appearance</h2>
        <p className="mt-1 text-[12px] text-ink-muted">
          Klyro uses one set of design tokens that both themes read from, so switching is
          instant and never reloads the page.
        </p>
      </div>

      <div className="space-y-2">
        {OPTIONS.map(({ value, label, hint, Icon }) => {
          const active = theme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={active}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition',
                active
                  ? 'border-primary bg-primary-soft'
                  : 'border-line bg-white hover:border-line-strong dark:bg-surface-raised',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                  active ? 'bg-primary text-primary-on' : 'bg-slate-100 text-ink-muted dark:bg-surface-sunken',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-ink-primary">{label}</span>
                <span className="block text-[11px] text-ink-muted">{hint}</span>
              </span>
              {active ? (
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Selected" />
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}

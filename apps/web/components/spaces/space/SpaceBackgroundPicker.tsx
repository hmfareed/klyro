'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const bgKey = (spaceId: string) => `klyro:space-bg:${spaceId}`;

export function readSpaceBackground(spaceId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(bgKey(spaceId));
  } catch {
    return null;
  }
}

export function writeSpaceBackground(spaceId: string, value: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (value) window.localStorage.setItem(bgKey(spaceId), value);
    else window.localStorage.removeItem(bgKey(spaceId));
  } catch { /* ignore */ }
}

/** Jira-style solid + gradient swatches (no external image dependency). */
export const SOLID_BACKGROUNDS = [
  '#F4F5F7',
  '#E9D5FF',
  '#DBEAFE',
  '#CFFAFE',
  '#D1FAE5',
  '#FCE7F3',
  '#1F2937',
  '#0EA5E9',
];

export const GRADIENT_BACKGROUNDS = [
  'linear-gradient(135deg, #E2E8F0 0%, #F8FAFC 100%)',
  'linear-gradient(135deg, #DDD6FE 0%, #FCE7F3 100%)',
  'linear-gradient(135deg, #BFDBFE 0%, #DBEAFE 50%, #E0E7FF 100%)',
  'linear-gradient(135deg, #67E8F9 0%, #38BDF8 50%, #818CF8 100%)',
  'linear-gradient(135deg, #6EE7B7 0%, #34D399 50%, #22D3EE 100%)',
  'linear-gradient(135deg, #FDA4AF 0%, #F9A8D4 50%, #FDE68A 100%)',
];

/**
 * Flyout panel matching the "Space background" reference: solid colors,
 * gradients, and a remove action. Persists per-space in localStorage.
 */
export function SpaceBackgroundPicker({
  spaceId,
  value,
  onChange,
  onClose,
}: {
  spaceId: string;
  value: string | null;
  onChange: (next: string | null) => void;
  onClose: () => void;
}) {
  const pick = (next: string | null) => {
    writeSpaceBackground(spaceId, next);
    onChange(next);
  };

  return (
    <div
      role="dialog"
      aria-label="Space background"
      className="w-72 overflow-hidden rounded-xl border border-line bg-white shadow-xl dark:bg-surface-raised"
    >
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <p className="text-[13px] font-bold text-ink-primary">Space background</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close background picker"
          className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="max-h-80 space-y-4 overflow-y-auto px-4 py-3">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Solid colors
          </p>
          <div className="flex flex-wrap gap-2">
            {SOLID_BACKGROUNDS.map((c) => {
              const active = value === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => pick(c)}
                  aria-label={`Background ${c}`}
                  aria-pressed={active}
                  title={c}
                  style={{ backgroundColor: c }}
                  className={cn(
                    'inline-flex h-9 w-9 items-center justify-center rounded-lg border transition',
                    active
                      ? 'border-primary ring-2 ring-primary/40'
                      : 'border-line hover:scale-105',
                  )}
                >
                  {active ? (
                    <Check
                      className="h-4 w-4"
                      aria-hidden
                      style={{ color: c === '#1F2937' ? '#fff' : '#0F172A' }}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Gradients
          </p>
          <div className="flex flex-wrap gap-2">
            {GRADIENT_BACKGROUNDS.map((g) => {
              const active = value === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => pick(g)}
                  aria-label="Gradient background"
                  aria-pressed={active}
                  title="Gradient"
                  style={{ background: g }}
                  className={cn(
                    'inline-flex h-9 w-9 items-center justify-center rounded-lg border transition',
                    active
                      ? 'border-primary ring-2 ring-primary/40'
                      : 'border-line hover:scale-105',
                  )}
                >
                  {active ? (
                    <Check className="h-4 w-4 text-slate-900" aria-hidden />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-ink-muted">
          Backgrounds are stored for this browser and applied to the space header
          instantly.
        </p>
      </div>

      <div className="border-t border-line-soft px-4 py-2.5">
        <button
          type="button"
          onClick={() => pick(null)}
          disabled={!value}
          className="w-full rounded-lg py-1.5 text-center text-[12px] font-semibold text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-surface-hover"
        >
          Remove background
        </button>
      </div>
    </div>
  );
}

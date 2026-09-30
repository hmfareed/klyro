'use client';

import React from 'react';
import { cn } from '@/lib/utils';

const GROUPS: { title: string; items: { keys: string[]; action: string }[] }[] = [
  {
    title: 'Global',
    items: [
      { keys: ['Ctrl', 'K'], action: 'Open global search' },
      { keys: ['Esc'], action: 'Close an overlay, drawer, or menu' },
    ],
  },
  {
    title: 'Navigation',
    items: [
      { keys: ['↑', '↓'], action: 'Move through search results' },
      { keys: ['Enter'], action: 'Open the highlighted result' },
      { keys: ['Tab'], action: 'Move to the next control' },
    ],
  },
  {
    title: 'Work items',
    items: [
      { keys: ['Enter'], action: 'Open the focused work item' },
      { keys: ['Space'], action: 'Select a focused row' },
    ],
  },
];

export default function ShortcutsSettingsPage() {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-[15px] font-bold text-ink-primary">Keyboard shortcuts</h2>
        <p className="mt-1 text-[12px] text-ink-muted">
          On macOS, replace <kbd className="rounded border border-line px-1">Ctrl</kbd> with{' '}
          <kbd className="rounded border border-line px-1">⌘</kbd>.
        </p>
      </div>

      {GROUPS.map((group) => (
        <div
          key={group.title}
          className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised"
        >
          <h3 className="border-b border-line-soft px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            {group.title}
          </h3>
          <ul className="divide-y divide-line-soft">
            {group.items.map((item) => (
              <li
                key={item.action}
                className="flex items-center justify-between gap-4 px-4 py-2.5"
              >
                <span className="text-[13px] text-ink-secondary">{item.action}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {item.keys.map((key) => (
                    <kbd
                      key={key}
                      className={cn(
                        'rounded border border-line bg-background-soft px-1.5 py-0.5',
                        'text-[10px] font-semibold text-ink-secondary',
                      )}
                    >
                      {key}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

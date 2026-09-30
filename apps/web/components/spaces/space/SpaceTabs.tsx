'use client';

import React from 'react';
import Link from 'next/link';
import { SPACE_TABS, tabHref, type Space } from '../lib/space';
import { cn } from '@/lib/utils';

/**
 * Revamp §7 — horizontal tab bar directly below the space header. One active
 * tab, blue text with a thin blue underline. Horizontally scrollable on narrow
 * screens (§23) rather than wrapping to a second row.
 */
export function SpaceTabs({
  spaceId,
  activeTab,
  space,
}: {
  spaceId: string;
  activeTab: string;
  space?: Space;
}) {
  return (
    <nav
      aria-label="Space sections"
      className="flex items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {SPACE_TABS.map(({ key, label, path, Icon }) => {
        const active = activeTab === key;
        return (
          <Link
            key={key}
            href={tabHref(spaceId, path)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[13px] font-semibold transition',
              active ? 'text-primary' : 'text-ink-secondary hover:text-ink-primary',
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
            {key === 'members' && space?.counters?.members ? (
              <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-ink-muted dark:bg-surface-sunken">
                {space.counters.members}
              </span>
            ) : null}
            {active ? (
              <span
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
                aria-hidden
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

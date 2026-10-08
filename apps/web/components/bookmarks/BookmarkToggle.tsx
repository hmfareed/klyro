'use client';

import React, { useState } from 'react';
import { Bookmark, Loader2 } from 'lucide-react';
import type { BookmarkResourceType } from '@klyro/types';
import { useBookmarks } from '@/components/spaces/lib/BookmarksContext';
import { cn } from '@/lib/utils';

interface BookmarkToggleProps {
  /** Required to write — the API scopes bookmarks to a workspace. */
  workspaceId?: string | null;
  resourceType: BookmarkResourceType;
  resourceId: string;
  title?: string;
  subtitle?: string;
  url?: string;
  className?: string;
  size?: 'sm' | 'md';
  showLabel?: boolean;
}

const ICON_SIZES = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4' } as const;

/**
 * The bookmark control for lists, boards, and drawers.
 *
 * Deliberately reads from `useBookmarks()` instead of fetching like the older
 * `BookmarkButton` does: that button issues one `/api/v1/bookmarks/check` per
 * instance, which is fine for a single modal but would mean one request per
 * table row (and blow the 300/min `api.read` limit on a long list). The store is
 * already hydrated app-wide, so every toggle here is free and instantly in sync.
 */
export function BookmarkToggle({
  workspaceId,
  resourceType,
  resourceId,
  title,
  subtitle,
  url,
  className,
  size = 'md',
  showLabel = false,
}: BookmarkToggleProps) {
  const { isBookmarked, toggle } = useBookmarks();
  const [pending, setPending] = useState(false);

  const active = isBookmarked(resourceType, resourceId);
  const disabled = !workspaceId || pending;

  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    if (disabled) return;
    setPending(true);
    toggle({
      workspaceId: String(workspaceId),
      resourceType,
      resourceId: String(resourceId),
      title,
      subtitle,
      url,
    })
      .catch(() => {
        /* the store rolls the optimistic update back on its own */
      })
      .finally(() => setPending(false));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      title={!workspaceId ? 'Unavailable outside a workspace' : active ? 'Remove from bookmarks' : 'Add to bookmarks'}
      aria-label={!workspaceId ? 'Unavailable outside a workspace' : active ? 'Remove from bookmarks' : 'Add to bookmarks'}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg p-1.5 transition',
        active
          ? 'text-amber-500 hover:bg-amber-50 hover:text-amber-600 dark:bg-amber-950/40 dark:hover:bg-amber-900/60'
          : 'text-ink-muted hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      {pending ? (
        <Loader2 className={cn(ICON_SIZES[size], 'animate-spin')} aria-hidden />
      ) : (
        <Bookmark
          className={cn(ICON_SIZES[size], 'transition-transform active:scale-125', active && 'fill-current')}
          aria-hidden
        />
      )}
      {showLabel ? (
        <span className="text-xs font-medium">{active ? 'Bookmarked' : 'Bookmark'}</span>
      ) : null}
    </button>
  );
}

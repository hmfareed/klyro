'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  // Aliased: `Bookmark` is already the resource type imported from @klyro/types.
  Bookmark as BookmarkIcon,
  ChevronRight,
  LayoutGrid,
  CheckSquare,
  MessageSquare,
  CalendarClock,
  FileText,
  GitBranch,
  Flag,
  type LucideIcon,
} from 'lucide-react';
import type { Bookmark, BookmarkResourceType } from '@klyro/types';
import { useBookmarks } from '@/components/spaces/lib/BookmarksContext';
import { OPEN_BOOKMARKS_EVENT } from './BookmarksDrawerHost';
import { Skeleton } from '@/components/spaces/ui/States';
import { cn } from '@/lib/utils';

const EXPANDED_KEY = 'klyro:bookmarksExpanded';

const RESOURCE_ICONS: Record<BookmarkResourceType, LucideIcon> = {
  project: LayoutGrid,
  task: CheckSquare,
  message: MessageSquare,
  meeting: CalendarClock,
  file: FileText,
  roadmap: GitBranch,
  milestone: Flag,
};

/**
 * The two sidebars draw their nav rows from different token sets — the shell
 * uses the `ink`/`surface` design tokens, `/workspace` uses Jira-style raw slate
 * — so the section has to borrow the host's own row treatment rather than
 * impose its own weight.
 */
const VARIANTS = {
  shell: {
    header: 'text-[13px] font-semibold text-ink-secondary',
    headerHover: 'hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover',
    headerPadding: 'px-2.5 py-2',
    icon: 'text-ink-secondary',
    chevron: 'text-ink-muted',
    row: 'px-2.5 py-[7px] text-[13px] font-medium text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover',
    rowIcon: 'text-ink-muted',
    rowPadding: 'pl-1.5 pr-7',
    muted: 'text-ink-muted',
  },
  workspace: {
    header: 'text-[13px] font-medium text-slate-600 dark:text-zinc-400',
    headerHover:
      'hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-zinc-900 dark:hover:text-white',
    headerPadding: 'px-3 py-[7px]',
    icon: 'text-slate-400 dark:text-zinc-400',
    chevron: 'text-slate-400 dark:text-zinc-500',
    row: 'px-3 py-[7px] text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900',
    rowIcon: 'text-slate-400 dark:text-zinc-500',
    rowPadding: 'pl-2.5 pr-7',
    muted: 'text-slate-400 dark:text-zinc-500',
  },
} as const;

type BookmarkedVariant = keyof typeof VARIANTS;

interface BookmarkedSectionProps {
  /** `workspace` matches /workspace's Jira-style sidebar, `shell` the AppShell rail. */
  variant?: BookmarkedVariant;
  /** Spaces to resolve project bookmarks into their real colored tile. */
  spaces?: Array<{
    id: string;
    name?: string | null;
    key?: string | null;
    color?: string | null;
  }>;
  /** Rows rendered before the "+N more" affordance. */
  limit?: number;
  /** Called after a row is activated — used to close the mobile drawer. */
  onNavigate?: () => void;
  className?: string;
}

/** Download links and other API paths must not go through the router. */
const isExternalTarget = (url: string) => !url.startsWith('/') || url.startsWith('/api/');

function SpaceTile({
  space,
}: {
  space: { name?: string | null; key?: string | null; color?: string | null };
}) {
  const letter = (space.key?.slice(0, 2) || space.name?.slice(0, 1) || 'S').toUpperCase();
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white shadow-sm"
      style={{ backgroundColor: space.color || '#0C66E4' }}
      aria-hidden
    >
      {letter}
    </span>
  );
}

/**
 * The collapsible Bookmarks section, shared by both sidebars. Backed entirely by
 * the bookmark store, so it lists every resource type the user has bookmarked —
 * spaces included — rather than a separate hand-rolled favourites list.
 */
export function BookmarkedSection({
  variant = 'shell',
  spaces,
  limit = 6,
  onNavigate,
  className,
}: BookmarkedSectionProps) {
  const router = useRouter();
  const { bookmarks, loading, error, reload, toggle } = useBookmarks();
  const [expanded, setExpanded] = useState(true);
  const style = VARIANTS[variant];

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(EXPANDED_KEY);
      if (stored !== null) setExpanded(stored !== 'collapsed');
    } catch {
      /* storage unavailable */
    }
  }, []);

  const toggleExpanded = useCallback(() => {
    setExpanded((prev) => {
      try {
        window.localStorage.setItem(EXPANDED_KEY, prev ? 'collapsed' : 'expanded');
      } catch {
        /* storage unavailable */
      }
      return !prev;
    });
  }, []);

  const spaceById = useMemo(() => {
    const map = new Map<string, NonNullable<BookmarkedSectionProps['spaces']>[number]>();
    for (const space of spaces ?? []) map.set(String(space.id), space);
    return map;
  }, [spaces]);

  const visible = useMemo(() => bookmarks.slice(0, limit), [bookmarks, limit]);
  const overflow = bookmarks.length - visible.length;

  const unstar = useCallback(
    (bookmark: Bookmark) => {
      toggle({
        workspaceId: String(bookmark.workspaceId),
        resourceType: bookmark.resourceType,
        resourceId: String(bookmark.resourceId),
      }).catch(() => {
        /* the store already rolled the optimistic update back */
      });
    },
    [toggle],
  );

  const activate = useCallback(
    (bookmark: Bookmark) => {
      const url = bookmark.url;
      if (!url) return;
      onNavigate?.();
      if (isExternalTarget(url)) {
        window.open(url, '_blank', 'noopener,noreferrer');
        return;
      }
      router.push(url);
    },
    [onNavigate, router],
  );

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={expanded}
        aria-label={expanded ? 'Collapse bookmarks' : 'Expand bookmarks'}
        title={expanded ? 'Collapse' : 'Expand'}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-lg transition',
          style.headerPadding,
          style.header,
          style.headerHover,
        )}
      >
        <BookmarkIcon className={cn('h-[18px] w-[18px] shrink-0', style.icon)} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">Bookmarks</span>
        <ChevronRight
          className={cn(
            'h-4 w-4 shrink-0 transition-transform',
            style.chevron,
            expanded && 'rotate-90',
          )}
          aria-hidden
        />
      </button>

      {expanded ? (
        <div className="ml-4 mt-0.5 space-y-1">
          {loading && bookmarks.length === 0 ? (
            <div className="space-y-1.5 px-3 py-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <Skeleton className="h-5 w-5 rounded-md" />
                  <Skeleton className="h-3 flex-1" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="px-3 py-2">
              <p className={cn('text-[11px] leading-relaxed', style.muted)}>{error}</p>
              <button
                type="button"
                onClick={reload}
                className={cn(
                  'mt-1 text-[11px] font-semibold transition hover:underline',
                  style.muted,
                )}
              >
                Try again
              </button>
            </div>
          ) : bookmarks.length === 0 ? (
            <p className={cn('px-3 py-2 text-[11px] leading-relaxed', style.muted)}>
              No bookmarks yet. Hover a space or work item and click the bookmark to pin it here.
            </p>
          ) : (
            <>
              {visible.map((bookmark) => {
                const Icon = RESOURCE_ICONS[bookmark.resourceType] ?? BookmarkIcon;
                const space =
                  bookmark.resourceType === 'project'
                    ? spaceById.get(String(bookmark.resourceId))
                    : undefined;
                const label = bookmark.title || 'Untitled';

                return (
                  <div key={bookmark.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => activate(bookmark)}
                      title={bookmark.subtitle ? `${label} — ${bookmark.subtitle}` : label}
                      className={cn(
                        'flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left transition',
                        style.rowPadding,
                        style.row,
                      )}
                    >
                      {space ? (
                        <SpaceTile space={space} />
                      ) : (
                        <Icon className={cn('h-[18px] w-[18px] shrink-0', style.rowIcon)} aria-hidden />
                      )}
                      <span className="truncate">{label}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => unstar(bookmark)}
                      aria-label={`Remove ${label} from bookmarks`}
                      title="Remove from bookmarks"
                      className="absolute right-1 rounded-md p-1 text-amber-500 opacity-0 transition hover:bg-amber-50 hover:text-amber-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 dark:hover:bg-amber-950/40"
                    >
                      <BookmarkIcon className="h-3.5 w-3.5 fill-current" aria-hidden />
                    </button>
                  </div>
                );
              })}

              {overflow > 0 ? (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent(OPEN_BOOKMARKS_EVENT))}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-3 py-[7px] text-left text-[11px] font-medium transition hover:bg-slate-50 dark:hover:bg-zinc-900',
                    style.muted,
                  )}
                >
                  {overflow} more bookmarked
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

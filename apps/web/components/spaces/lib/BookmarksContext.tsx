'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Bookmark, BookmarkResourceType, ToggleBookmarkInput } from '@klyro/types';
import { apiFetch } from './api';
import { useAuth } from '@/lib/auth-context';

interface BookmarksValue {
  /** Most recently starred first, across every workspace the user belongs to. */
  bookmarks: Bookmark[];
  loading: boolean;
  error: string;
  reload: () => void;
  isBookmarked: (resourceType: BookmarkResourceType, resourceId: string) => boolean;
  /**
   * Flips a bookmark and reconciles the list locally so the sidebar and any
   * `BookmarkButton` elsewhere stay in step. Rejects on failure, by which point
   * the optimistic state has already been rolled back.
   */
  toggle: (input: ToggleBookmarkInput) => Promise<void>;
}

const BookmarksContext = createContext<BookmarksValue | null>(null);

const LIST_LIMIT = 100;

const matches = (bookmark: Bookmark, resourceType: BookmarkResourceType, resourceId: string) =>
  bookmark.resourceType === resourceType && String(bookmark.resourceId) === String(resourceId);

/**
 * The single store behind the Starred section in both sidebars. It is
 * intentionally cross-workspace: the sidebar is global and the app has no
 * "current workspace" context outside individual routes, so scoping here would
 * silently hide stars.
 *
 * Starring also happens elsewhere (e.g. `components/bookmarks/BookmarkButton`
 * inside the legacy task modal), so this listens for the `klyro:bookmark-updated`
 * window event that button already dispatches instead of assuming it is the only
 * writer. Mounted in the root layout so it covers `/workspace` (its own inline
 * sidebar) as well as the `AppShell` routes.
 */
export function BookmarksProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);

  // Mirror of `bookmarks` so callbacks read the latest list without being
  // re-created, and without side effects inside a state updater.
  const latest = useRef<Bookmark[]>(bookmarks);
  latest.current = bookmarks;

  useEffect(() => {
    // Don't fire before we know who the user is — unauthenticated routes would
    // just collect 401s.
    if (authLoading) return;
    if (!user) {
      setBookmarks([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);

    apiFetch<{ bookmarks: Bookmark[] }>(`/api/v1/bookmarks?scope=all&limit=${LIST_LIMIT}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!active) return;
        setBookmarks(Array.isArray(data?.bookmarks) ? data.bookmarks : []);
        setError('');
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load starred items');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [authLoading, user, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  // Stay in sync with stars toggled by other surfaces.
  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent).detail as
        | { resourceType?: BookmarkResourceType; resourceId?: string; bookmarked?: boolean }
        | undefined;
      if (!detail?.resourceType || !detail.resourceId) return;
      const { resourceType, resourceId, bookmarked } = detail;

      if (bookmarked === false) {
        setBookmarks((prev) => prev.filter((b) => !matches(b, resourceType!, resourceId!)));
        return;
      }

      // On star the event carries no title or url, so re-read rather than
      // rendering a nameless placeholder row.
      const known = latest.current.some((b) => matches(b, resourceType!, resourceId!));
      if (!known) setNonce((n) => n + 1);
    };

    window.addEventListener('klyro:bookmark-updated', handleUpdate);
    return () => window.removeEventListener('klyro:bookmark-updated', handleUpdate);
  }, []);

  const isBookmarked = useCallback(
    (resourceType: BookmarkResourceType, resourceId: string) =>
      latest.current.some((b) => matches(b, resourceType, resourceId)),
    [],
  );

  const toggle = useCallback(async (input: ToggleBookmarkInput) => {
    const { resourceType, resourceId } = input;
    const wasBookmarked = latest.current.some((b) => matches(b, resourceType, resourceId));

    if (wasBookmarked) {
      setBookmarks((prev) => prev.filter((b) => !matches(b, resourceType, resourceId)));
    } else {
      // Optimistic insert using the caller's own title/url so the row appears in
      // the Starred section on the same frame as the click.
      const optimistic: Bookmark = {
        id: `optimistic:${resourceType}:${resourceId}`,
        userId: '',
        workspaceId: input.workspaceId,
        resourceType,
        resourceId: String(resourceId),
        title: input.title || 'Untitled',
        subtitle: input.subtitle,
        url: input.url || '',
        meta: input.meta,
        createdAt: new Date(),
      };
      setBookmarks((prev) => [optimistic, ...prev]);
    }

    try {
      const result = await apiFetch<{ bookmarked: boolean; bookmark?: Bookmark }>(
        '/api/v1/bookmarks/toggle',
        { method: 'POST', body: input },
      );

      setBookmarks((prev) => {
        const rest = prev.filter((b) => !matches(b, resourceType, resourceId));
        return result?.bookmarked && result.bookmark ? [result.bookmark, ...rest] : rest;
      });

      window.dispatchEvent(
        new CustomEvent('klyro:bookmark-updated', {
          detail: { resourceType, resourceId, bookmarked: Boolean(result?.bookmarked) },
        }),
      );
    } catch (err) {
      if (wasBookmarked) {
        // Re-read so the row comes back with its server-assigned id.
        setNonce((n) => n + 1);
      } else {
        setBookmarks((prev) => prev.filter((b) => !matches(b, resourceType, resourceId)));
      }
      throw err;
    }
  }, []);

  const value = useMemo(
    () => ({ bookmarks, loading, error, reload, isBookmarked, toggle }),
    [bookmarks, loading, error, reload, isBookmarked, toggle],
  );

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
}

export function useBookmarks(): BookmarksValue {
  const ctx = useContext(BookmarksContext);
  if (!ctx) throw new Error('useBookmarks must be used inside <BookmarksProvider>');
  return ctx;
}

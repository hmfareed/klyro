'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Loader2, Search, CornerDownLeft, ArrowUp, ArrowDown, Compass } from 'lucide-react';
import { apiFetchEnvelope, useDebounced } from '../lib/api';
import { SpaceIcon } from '../ui/SpaceIcon';
import { Avatar } from '../ui/Avatar';
import { useSpaces } from '../lib/SpacesContext';

/**
 * Shape returned by GET /api/v1/search — a flat item per category, grouped in a
 * `results` record. `url` is computed server-side and is already a deep link.
 */
interface SearchItem {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  category: string;
  meta?: { avatarUrl?: string; status?: string; priority?: string; isPrivate?: boolean };
}

const CATEGORY_LABEL: Record<string, string> = {
  project: 'Spaces',
  task: 'Work items',
  person: 'People',
  channel: 'Channels',
  roadmap: 'Roadmaps',
  navigation: 'Go to',
  action: 'Actions',
};

/** Revamp §3.2 lists Spaces, projects/work items, files, and people. */
const CATEGORY_ORDER = ['project', 'task', 'person', 'roadmap', 'channel', 'navigation', 'action'];

export function CommandSearch({
  open,
  onClose,
  workspaceId,
}: {
  open: boolean;
  onClose: () => void;
  /** Required by the search endpoint; also scopes results to one workspace. */
  workspaceId?: string | null;
}) {
  const router = useRouter();
  const { spaces } = useSpaces();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const debounced = useDebounced(query, 200);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCursor(0);
    setItems([]);
    try {
      const stored = JSON.parse(window.localStorage.getItem('klyro:recentSearches') ?? '[]');
      setRecent(Array.isArray(stored) ? stored : []);
    } catch {
      setRecent([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = debounced.trim();
    if (!term || !workspaceId) {
      setItems([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);

    apiFetchEnvelope<{ data: { results?: Record<string, SearchItem[]> } }>(
      `/api/v1/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(term)}&limit=20`,
      { signal: controller.signal },
    )
      .then((json) => {
        if (!active) return;
        const results = json?.data?.results ?? {};
        const flat = CATEGORY_ORDER.flatMap((key) =>
          Array.isArray(results[key]) ? results[key]! : [],
        );
        setItems(flat);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        // A failed search must not blank the palette — fall back to local
        // space-name matching so the user still has somewhere to go.
        setItems(localSpaceHits(spaces, term));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [debounced, open, spaces, workspaceId]);

  const grouped = useMemo(() => {
    const map = new Map<string, SearchItem[]>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return CATEGORY_ORDER.filter((key) => map.has(key)).map(
      (key) => [key, map.get(key)!] as const,
    );
  }, [items]);

  const flat = useMemo(() => grouped.flatMap(([, list]) => list), [grouped]);

  const remember = useCallback(
    (term: string) => {
      const trimmed = term.trim();
      if (!trimmed) return;
      setRecent((prev) => {
        const next = [trimmed, ...prev.filter((t) => t !== trimmed)].slice(0, 6);
        try {
          window.localStorage.setItem('klyro:recentSearches', JSON.stringify(next));
        } catch {
          /* best-effort */
        }
        return next;
      });
    },
    [],
  );

  const go = useCallback(
    (item: SearchItem) => {
      remember(query);
      onClose();
      router.push(item.url);
    },
    [onClose, query, remember, router],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (flat.length === 0) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setCursor((c) => (c + 1) % flat.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setCursor((c) => (c - 1 + flat.length) % flat.length);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const item = flat[cursor];
        if (item) go(item);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, flat, cursor, go, onClose]);

  if (!open || typeof document === 'undefined') return null;

  let running = -1;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-overlay/40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Klyro"
        className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-lg dark:bg-surface-raised"
      >
        <div className="flex items-center gap-2.5 border-b border-line-soft px-4">
          <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="Search spaces, projects, or people…"
            aria-label="Search spaces, projects, or people"
            className="h-12 flex-1 bg-transparent text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ink-muted" aria-hidden />
          ) : null}
          <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted sm:block">
            Esc
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {query.trim() === '' ? (
            recent.length > 0 ? (
              <div>
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  Recent searches
                </p>
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink-secondary transition hover:bg-slate-100 dark:hover:bg-surface-hover"
                  >
                    <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                    {term}
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-2.5 py-10 text-center">
                <Compass className="mx-auto mb-2 h-5 w-5 text-ink-muted" aria-hidden />
                <p className="text-xs text-ink-muted">
                  Search your spaces, work items, and people.
                </p>
                {!workspaceId ? (
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Open a space to enable workspace-wide search.
                  </p>
                ) : null}
              </div>
            )
          ) : flat.length === 0 && !loading ? (
            <div className="px-2.5 py-10 text-center">
              <p className="text-[13px] font-semibold text-ink-primary">No results found</p>
              <p className="mt-1 text-xs text-ink-muted">
                Nothing matches “{query.trim()}”.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-3 text-xs font-semibold text-primary hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            grouped.map(([category, list]) => (
              <div key={category}>
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  {CATEGORY_LABEL[category] ?? category}
                </p>
                {list.map((item) => {
                  running += 1;
                  const index = running;
                  const active = index === cursor;
                  return (
                    <button
                      key={`${item.category}-${item.id}`}
                      type="button"
                      onMouseEnter={() => setCursor(index)}
                      onClick={() => go(item)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                        active
                          ? 'bg-primary-soft'
                          : 'hover:bg-slate-100 dark:hover:bg-surface-hover'
                      }`}
                    >
                      <ResultGlyph category={item.category} item={item} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-ink-primary">
                          {item.title}
                        </span>
                        {item.subtitle ? (
                          <span className="block truncate text-[11px] text-ink-muted">
                            {item.subtitle}
                          </span>
                        ) : null}
                      </span>
                      {active ? (
                        <CornerDownLeft
                          className="h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line-soft px-4 py-2 text-[10px] font-medium text-ink-muted">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ArrowUp className="h-3 w-3" aria-hidden />
              <ArrowDown className="h-3 w-3" aria-hidden />
              navigate
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" aria-hidden />
              open
            </span>
          </span>
          <span>{flat.length > 0 ? `${flat.length} result${flat.length === 1 ? '' : 's'}` : ''}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ResultGlyph({ category, item }: { category: string; item: SearchItem }) {
  if (category === 'person') {
    return <Avatar name={item.title} avatarUrl={item.meta?.avatarUrl} size="xs" />;
  }
  if (category === 'project') {
    return <SpaceIcon space={{ name: item.title }} size="xs" />;
  }
  if (category === 'channel') {
    return (
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line text-[9px] font-bold text-ink-muted">
        #
      </span>
    );
  }
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line text-[8px] font-bold text-ink-muted">
      WI
    </span>
  );
}

function localSpaceHits(spaces: { id: string; name: string; key?: string; description?: string }[], term: string): SearchItem[] {
  const needle = term.toLowerCase();
  return spaces
    .filter(
      (s) =>
        s.name?.toLowerCase().includes(needle) ||
        s.description?.toLowerCase().includes(needle) ||
        s.key?.toLowerCase().includes(needle),
    )
    .slice(0, 8)
    .map((s) => ({
      id: String(s.id),
      title: s.name,
      subtitle: s.key,
      url: `/spaces/${s.id}`,
      category: 'project',
    }));
}

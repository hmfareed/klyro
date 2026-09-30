'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { apiFetchEnvelope, ApiError } from './api';
import type { Space } from './space';

interface SpacesValue {
  spaces: Space[];
  loading: boolean;
  error: string;
  reload: () => void;
  /** Optimistic insert so a new space appears in the sidebar immediately. */
  upsert: (space: Space) => void;
  remove: (spaceId: string) => void;
}

const SpacesContext = createContext<SpacesValue | null>(null);

const STORAGE_KEY = 'klyro:spaces';

function readCached(): Space[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Space[]) : [];
  } catch {
    return [];
  }
}

/**
 * Single source of truth for the user's spaces. The sidebar, the command
 * palette, and the create dialog all read from here so "Your Spaces" can never
 * disagree with itself.
 */
export function SpacesProvider({ children }: { children: React.ReactNode }) {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    // Paint the sidebar from cache immediately, then reconcile with the server.
    const cached = readCached();
    if (cached.length) setSpaces(cached);

    const controller = new AbortController();
    let active = true;

    apiFetchEnvelope<{ data: Space[] }>('/api/v1/projects/joined', {
      signal: controller.signal,
    })
      .then((json) => {
        if (!active) return;
        const next = Array.isArray(json?.data) ? json.data : [];
        setSpaces(next);
        setError('');
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* quota or private mode — cache is best-effort */
        }
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        // A cold cache plus a network failure should still surface, but a warm
        // cache is a better experience than an error.
        if (readCached().length === 0) {
          setError(err instanceof Error ? err.message : 'Could not load your spaces');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const upsert = useCallback((space: Space) => {
    setSpaces((prev) => {
      const id = String(space.id);
      const index = prev.findIndex((s) => String(s.id) === id);
      const next = index >= 0 ? prev.map((s, i) => (i === index ? space : s)) : [space, ...prev];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* best-effort */
      }
      return next;
    });
  }, []);

  const remove = useCallback((spaceId: string) => {
    setSpaces((prev) => {
      const next = prev.filter((s) => String(s.id) !== String(spaceId));
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* best-effort */
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ spaces, loading, error, reload, upsert, remove }),
    [spaces, loading, error, reload, upsert, remove],
  );

  return <SpacesContext.Provider value={value}>{children}</SpacesContext.Provider>;
}

export function useSpaces(): SpacesValue {
  const ctx = useContext(SpacesContext);
  if (!ctx) {
    throw new Error('useSpaces must be used inside <SpacesProvider>');
  }
  return ctx;
}

/** Sorted for the sidebar: active first, then most recently updated. */
export function sortSpaces(spaces: Space[]): Space[] {
  const rank: Record<string, number> = { active: 0, planning: 1, paused: 2, completed: 3, archived: 4 };
  return [...spaces].sort((a, b) => {
    const byStatus = (rank[a.status ?? 'active'] ?? 9) - (rank[b.status ?? 'active'] ?? 9);
    if (byStatus !== 0) return byStatus;
    const at = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    const bt = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    return bt - at;
  });
}

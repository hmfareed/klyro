'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Thrown for non-2xx responses so callers can branch on `status`. */
export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

function extractError(json: any, status: number): string {
  const err = json?.error;
  if (typeof err === 'string' && err) return err;
  if (err && typeof err.message === 'string' && err.message) return err.message;
  if (typeof json?.message === 'string' && json.message) return json.message;
  return `Request failed (${status})`;
}

type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

/**
 * The one place new space code talks to the API. Normalizes the three error
 * shapes the existing routes return (`{error: string}`,
 * `{error: {message}}`, `{message}`) and always throws `ApiError` with `status`
 * so 401/403/404 can be distinguished.
 */
export async function apiFetch<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? 'GET',
    credentials: 'same-origin',
    headers: opts.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: opts.signal,
  });

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError(extractError(json, res.status), res.status, json);
  }
  return (json as { data?: T })?.data !== undefined
    ? ((json as { data: T }).data as T)
    : ((json ?? {}) as T);
}

/** Same as `apiFetch` but returns the whole envelope (some routes nest `data`). */
export async function apiFetchEnvelope<T = any>(
  path: string,
  opts: Opts = {},
): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? 'GET',
    credentials: 'same-origin',
    headers: opts.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: opts.signal,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(extractError(json, res.status), res.status, json);
  }
  return json as T;
}

export interface QueryState<T> {
  data: T | null;
  loading: boolean;
  error: string;
  /** Distinguishes "you can't see this" from "it broke" — revamp §21. */
  denied: boolean;
  reload: () => void;
  setData: (updater: T | ((prev: T | null) => T | null)) => void;
}

/**
 * GET-with-lifecycle helper. Aborts in-flight requests when deps change so fast
 * tab/space switching can't land a stale response (the existing shell has no
 * AbortController anywhere and races on every tab click).
 */
export function useQuery<T>(
  path: string | null,
  deps: unknown[] = [],
): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const lastPath = useRef(path);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      setError('');
      setDenied(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setDenied(false);
    lastPath.current = path;

    apiFetch<T>(path, { signal: controller.signal })
      .then((result) => {
        if (!active) return;
        setData(result);
        setError('');
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = err instanceof ApiError ? err.status : 0;
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Request failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, nonce, ...deps]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const update = useCallback((updater: T | ((prev: T | null) => T | null)) => {
    setData((prev) =>
      typeof updater === 'function' ? (updater as (p: T | null) => T | null)(prev) : updater,
    );
  }, []);

  return { data, loading, error, denied, reload, setData: update };
}

/** Revamp §22 — global Escape closes overlays. */
export function useEscapeKey(enabled: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onEscape();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled, onEscape]);
}

/** Revamp §18 — search updates without a submit button. */
export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function timeAgo(d?: string | Date | null) {
  if (!d) return '';
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDate(d?: string | Date | null) {
  if (!d) return '';
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return '';
  return new Date(t).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isOverdue(due?: string | Date | null, status?: string | null) {
  if (!due) return false;
  if (status === 'done' || status === 'canceled') return false;
  const t = new Date(due).getTime();
  return !Number.isNaN(t) && t < Date.now();
}

'use client';

// Tiny TTL cache for hot profile reads (§67). Short-lived (30s) so the
// UI stays live; mutations invalidate their own endpoints. Authenticated
// JSON GETs only — never used for paginated cursors, follow state,
// achievements (unlock detection must run live), or notifications.

const TTL_MS = 30 * 1000;
const cache = new Map<string, { data: any; ts: number }>();

export async function cachedGet<T = any>(url: string, ttlMs = TTL_MS): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;
  const res = await fetch(url);
  const json = (await res.json().catch(() => null)) as T;
  if (res.ok) cache.set(url, { data: json, ts: Date.now() });
  if (!res.ok) {
    const err: any = new Error((json as any)?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

export function invalidateCached(prefix: string) {
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

export function profileCacheKey(username: string, resource: string, extra = '') {
  return `/api/v1/users/${encodeURIComponent(username)}/${resource}${extra}`;
}

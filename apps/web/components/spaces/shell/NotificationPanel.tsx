'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Loader2, BellOff } from 'lucide-react';
import { apiFetchEnvelope, timeAgo } from '../lib/api';
import { EmptyState } from '../ui/States';
import { Avatar } from '../ui/Avatar';

/** Mirrors shapeNotification() in packages/core/.../notificationService.ts. */
interface Notification {
  id: string;
  type?: string;
  title?: string;
  body?: string;
  url?: string;
  entityType?: string;
  read: boolean;
  seen?: boolean;
  status?: string | null;
  actor?: { id?: string; name?: string | null; username?: string; avatarUrl?: string | null } | null;
  createdAt?: string;
}

/**
 * Revamp §3.3 / §28 — unread count in the top bar, a panel that deep-links to
 * the relevant space or work item, and "Mark all as read". Failures degrade to
 * an inline retry rather than blocking the workspace.
 */
export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [marking, setMarking] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: { data?: Notification[] } }>('/api/v1/notifications?limit=30', {
      signal: controller.signal,
    })
      .then((json) => {
        if (!active) return;
        setItems(Array.isArray(json?.data?.data) ? json.data.data! : []);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load notifications');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [nonce]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const markAllRead = async () => {
    setMarking(true);
    try {
      await apiFetchEnvelope('/api/v1/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      setNonce((n) => n + 1);
    } finally {
      setMarking(false);
    }
  };

  const openNotification = (n: Notification) => {
    if (!n.read) {
      apiFetchEnvelope(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    }
    onClose();
    // `url` is a deep link computed server-side; fall back to the space index.
    router.push(n.url || '/spaces');
  };

  const unread = items.filter((n) => !n.read).length;

  return (
    <>
      <div className="fixed inset-0 z-[90]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label="Notifications"
        className="fixed right-4 top-[68px] z-[95] flex max-h-[70vh] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-lg dark:bg-surface-raised"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-bold text-ink-primary">Notifications</h2>
            {unread > 0 ? (
              <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-on">
                {unread}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={markAllRead}
            disabled={unread === 0 || marking}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-primary transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden />
            Mark all read
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            </div>
          ) : error ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs font-semibold text-ink-primary">Could not load notifications</p>
              <p className="mt-1 text-[11px] text-ink-muted">{error}</p>
              <button
                type="button"
                onClick={() => setNonce((n) => n + 1)}
                className="mt-3 text-[11px] font-semibold text-primary hover:underline"
              >
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<BellOff className="h-5 w-5" />}
              title="You're all caught up"
              body="Mentions, assignments, and status changes will show up here."
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className={`flex w-full gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-surface-hover ${
                      n.read ? '' : 'bg-primary-soft/40'
                    }`}
                  >
                    <Avatar
                      name={n.actor?.name ?? 'Klyro'}
                      avatarUrl={n.actor?.avatarUrl}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-snug text-ink-primary">
                        {n.title ?? n.type ?? 'Update'}
                      </span>
                      {n.body ? (
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-secondary">
                          {n.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-[10px] font-medium text-ink-muted">
                        {timeAgo(n.createdAt)}
                      </span>
                    </span>
                    {!n.read ? (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-label="Unread"
                      />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

/** Bell + unread dot. Owns its own count so the top bar stays cheap. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const loadCount = useCallback(() => {
    apiFetchEnvelope<{ data?: { unread?: number } }>('/api/v1/notifications/unread-count')
      .then((json) => setUnread(Number(json?.data?.unread ?? 0) || 0))
      .catch(() => {});
  }, []);

  useEffect(loadCount, [loadCount]);
  useEffect(() => {
    if (!open) return;
    // Re-sync when the panel closes, since marking read changes the count.
    loadCount();
  }, [open, loadCount]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative rounded-lg p-2 text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {unread > 0 ? (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-white dark:ring-surface-raised" />
        ) : null}
      </button>
      {open ? <NotificationPanel onClose={() => setOpen(false)} /> : null}
    </>
  );
}

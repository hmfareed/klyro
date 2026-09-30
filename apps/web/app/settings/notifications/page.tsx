'use client';

import React, { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { EmptyState } from '@/components/spaces/ui/States';
import { apiFetchEnvelope, timeAgo } from '@/components/spaces/lib/api';

interface Notification {
  id: string;
  title?: string;
  body?: string;
  read: boolean;
  createdAt?: string;
}

/**
 * Notification preferences are per-user and workspace-scoped. The backend
 * exposes no preference endpoint yet, so this surfaces the real feed and states
 * the gap rather than rendering toggles that would not persist.
 */
export default function NotificationSettingsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetchEnvelope<{ data?: { data?: Notification[] } }>('/api/v1/notifications?limit=20')
      .then((json) => {
        if (!active) return;
        setItems(Array.isArray(json?.data?.data) ? json.data.data! : []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-[15px] font-bold text-ink-primary">Notifications</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
          Klyro currently sends notifications for mentions, assignments, comments, and status
          changes. Per-category preferences are not yet configurable.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
        <h3 className="border-b border-line-soft px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          Recent notifications
        </h3>
        {loading ? (
          <p className="px-4 py-6 text-center text-[12px] text-ink-muted">Loading…</p>
        ) : error ? (
          <p className="px-4 py-6 text-center text-[12px] text-danger">{error}</p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<BellOff className="h-5 w-5" />}
            title="No notifications"
            body="You're all caught up."
          />
        ) : (
          <ul className="divide-y divide-line-soft">
            {items.map((n) => (
              <li key={n.id} className="flex items-start gap-2.5 px-4 py-2.5">
                <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-ink-primary">
                    {n.title}
                  </span>
                  {n.body ? (
                    <span className="mt-0.5 block text-[11px] text-ink-muted">{n.body}</span>
                  ) : null}
                  <span className="mt-0.5 block text-[10px] text-ink-muted">
                    {timeAgo(n.createdAt)}
                  </span>
                </span>
                {!n.read ? (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

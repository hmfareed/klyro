'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/spaces/ui/Button';
import { StatusBadge, PriorityBadge } from '@/components/spaces/ui/Badge';
import { ErrorState, PermissionDenied, Skeleton } from '@/components/spaces/ui/States';
import { WorkItemDrawer } from '@/components/spaces/space/WorkItemDrawer';
import { useSpace } from '../../layout';
import { apiFetch, formatDate, timeAgo } from '@/components/spaces/lib/api';
import { tabHref, type WorkItem } from '@/components/spaces/lib/space';

/**
 * Revamp §26 — /spaces/:spaceId/work-items/:itemId is a shareable, refresh-safe
 * deep link. It renders the same drawer as the in-app path so a user who lands
 * here directly still gets the full detail view and a way back to the space.
 */
export default function WorkItemPage() {
  const params = useParams<{ spaceId: string; itemId: string }>();
  const router = useRouter();
  const { members, reload } = useSpace();

  const [item, setItem] = useState<WorkItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);

  const spaceId = String(params.spaceId);
  const itemId = String(params.itemId);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetch<WorkItem>(`/api/v1/tasks/${itemId}`, { signal: controller.signal })
      .then((result) => {
        if (active) setItem(result);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = (err as { status?: number })?.status ?? 0;
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Could not load this work item');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [itemId]);

  if (denied) return <PermissionDenied />;

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-start gap-3 p-5">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-72" />
          <Skeleton className="h-3 w-96 opacity-70" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="p-5">
        <ErrorState
          title="Work item not found"
          message={error || 'This work item may have been deleted.'}
        />
      </div>
    );
  }

  return (
    <>
      {/* Revamp §12 — a summary page behind the URL, so the link is meaningful
          even before the drawer opens. */}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {item.key ? (
              <span className="rounded border border-line px-1.5 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                {item.key}
              </span>
            ) : null}
            <StatusBadge status={item.status} />
            <PriorityBadge priority={item.priority} />
          </div>

          <h1 className="text-xl font-bold leading-snug tracking-tight text-ink-primary">
            {item.title}
          </h1>

          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
            <span>Created {formatDate(item.createdAt) || '—'}</span>
            <span>Updated {timeAgo(item.updatedAt) || '—'}</span>
            {item.dueDate ? <span>Due {formatDate(item.dueDate)}</span> : null}
          </p>

          {item.description ? (
            <p className="mt-4 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-secondary">
              {item.description}
            </p>
          ) : (
            <p className="mt-4 text-[13px] italic text-ink-muted">No description.</p>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => setItem({ ...item })}>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Open details
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => router.push(tabHref(spaceId, 'list'))}
            >
              Back to List
            </Button>
          </div>
        </div>
      </div>

      <WorkItemDrawer
        item={item}
        spaceId={spaceId}
        members={members}
        onClose={() => router.push(tabHref(spaceId, 'list'))}
        onChanged={reload}
        onDeleted={() => router.push(tabHref(spaceId, 'list'))}
      />
    </>
  );
}

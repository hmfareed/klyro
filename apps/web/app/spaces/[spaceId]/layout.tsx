'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { SpaceHeader } from '@/components/spaces/space/SpaceHeader';
import { WorkItemDrawer } from '@/components/spaces/space/WorkItemDrawer';
import { Skeleton } from '@/components/spaces/ui/States';
import { apiFetch } from '@/components/spaces/lib/api';
import { tabHref, type Member, type Space, type WorkItem } from '@/components/spaces/lib/space';

interface SpaceContextValue {
  space: Space;
  members: Member[];
  reload: () => void;
  applyUpdate: (next: Space) => void;
  /** Opens a work item in the shared drawer (§12). */
  openItem: (item: WorkItem) => void;
  closeItem: () => void;
}

const SpaceContext = createContext<SpaceContextValue | null>(null);

/** Lets any tab read the loaded space without refetching it. */
export function useSpace(): SpaceContextValue {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error('useSpace must be used inside a space layout');
  return ctx;
}

/** Derives the active tab from the pathname so the URL is the source of truth. */
function useActiveTab(): string {
  const pathname = usePathname();
  const params = useParams<{ spaceId: string }>();
  const prefix = `/spaces/${params.spaceId}`;
  if (pathname === prefix) return 'overview';
  const rest = pathname.slice(prefix.length + 1);
  const segment = rest.split('/')[0] ?? '';
  return segment && segment !== 'work-items' ? segment : 'overview';
}

/**
 * Revamp §6 / §7 / §27 — the space identity and its horizontal tabs render
 * above every tab, so the user always knows which space they are inside. The
 * space is fetched once here and shared with all tabs.
 */
export default function SpaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ spaceId: string }>();
  const router = useRouter();
  const spaceId = String(params.spaceId);
  const activeTab = useActiveTab();

  const [space, setSpace] = useState<Space | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [activeItem, setActiveItem] = useState<WorkItem | null>(null);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    setDenied(false);

    apiFetch<Space>(`/api/v1/projects/${spaceId}`, { signal: controller.signal })
      .then((result) => {
        if (active) setSpace(result);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = (err as { status?: number })?.status ?? 0;
        // 404 covers "not found" and "no access" — do not leak existence (§19).
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Could not load this space');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, nonce]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    apiFetch<any[]>(`/api/v1/projects/${spaceId}/members`, { signal: controller.signal })
      .then((rows) => {
        if (!active) return;
        setMembers(
          (Array.isArray(rows) ? rows : [])
            .map((r) => r?.user)
            .filter(Boolean)
            .map((u: any) => ({
              id: String(u.id ?? u._id),
              name: u.name,
              username: u.username,
              email: u.email,
              avatarUrl: u.avatarUrl,
              jobTitle: u.jobTitle,
            })),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId]);

  const applyUpdate = useCallback((next: Space) => {
    setSpace((prev) => (prev ? { ...prev, ...next } : next));
  }, []);

  const openItem = useCallback((item: WorkItem) => setActiveItem(item), []);
  const closeItem = useCallback(() => setActiveItem(null), []);

  const value = useMemo(
    () =>
      space
        ? { space, members, reload, applyUpdate, openItem, closeItem }
        : null,
    [space, members, reload, applyUpdate, openItem, closeItem],
  );

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-line-soft px-5 py-4">
          <div className="flex items-start gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-56" />
              <Skeleton className="h-3 w-96 opacity-70" />
            </div>
          </div>
          <div className="mt-4 flex gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-3 w-16" />
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-2 p-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (denied || !space) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>
        </span>
        <p className="text-sm font-bold text-ink-primary">
          {denied ? "You don't have access to this space" : 'Space not found'}
        </p>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
          {denied
            ? 'Ask a space owner to invite you, or head back to your spaces to continue.'
            : error || 'This space may have been deleted or archived.'}
        </p>
        <button
          type="button"
          onClick={() => router.push('/spaces')}
          className="mt-4 rounded-lg bg-primary px-3.5 py-2 text-[13px] font-semibold text-primary-on transition hover:bg-primary-hover"
        >
          Back to spaces
        </button>
      </div>
    );
  }

  return (
    <SpaceContext.Provider value={value}>
      <div className="flex min-h-0 flex-1 flex-col">
        <SpaceHeader space={space} activeTab={activeTab} />
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>

      {activeItem ? (
        <WorkItemDrawer
          item={activeItem}
          spaceId={spaceId}
          members={members}
          onClose={closeItem}
          onChanged={reload}
          onDeleted={() => router.push(tabHref(spaceId, activeTab))}
        />
      ) : null}
    </SpaceContext.Provider>
  );
}

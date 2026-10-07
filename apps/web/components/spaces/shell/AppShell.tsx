'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { TopBar } from './TopBar';
import { Sidebar, MobileSidebarDrawer } from './Sidebar';
import { SpacesProvider, useSpaces } from '../lib/SpacesContext';
import { CreateSpaceDialog } from '../dialogs/CreateSpaceDialog';

const COLLAPSE_KEY = 'klyro:sidebarCollapsed';

/**
 * Derives the active workspace from the URL so global search can scope itself
 * to it. The search endpoint requires a workspaceId, so without this the palette
 * silently degrades. Falls back to the user's default workspace.
 */
function useActiveWorkspaceId(): string | null {
  const { user } = useAuth();
  const pathname = usePathname();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/workspaces', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        const list = json?.data ?? json;
        if (Array.isArray(list) && list.length > 0) {
          const match = list.find((w: any) => w.id === user?.workspaceId) ?? list[0];
          setWorkspaceId(match?.id ?? match?._id ?? null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.workspaceId, pathname]);

  return workspaceId;
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { upsert } = useSpaces();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const workspaceId = useActiveWorkspaceId();

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    const handleOpenCreateSpace = () => setCreateOpen(true);
    window.addEventListener('klyro:open-create-space', handleOpenCreateSpace);
    return () => window.removeEventListener('klyro:open-create-space', handleOpenCreateSpace);
  }, []);

  // No session in the SPA context. Redirect in an effect — doing this during
  // render is a side effect React is entitled to run more than once.
  const unauthenticated = !loading && !user;
  useEffect(() => {
    if (!unauthenticated) return;
    if (window.location.pathname.startsWith('/auth')) return;
    window.location.href = `/auth/login?next=${encodeURIComponent(
      window.location.pathname + window.location.search,
    )}`;
  }, [unauthenticated]);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
    } catch {
      /* private mode */
    }
  };

  if (loading || unauthenticated) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-ink-muted" aria-hidden />
        <span className="sr-only">
          {unauthenticated ? 'Redirecting to sign in' : 'Loading Klyro'}
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-ink-primary">
      <TopBar
        onToggleSidebar={() => setDrawerOpen(true)}
        workspaceId={workspaceId}
      />

      <div className="flex min-h-0 flex-1">
        <aside
          className={`hidden shrink-0 border-r border-line transition-[width] duration-150 lg:block ${
            collapsed ? 'w-[60px]' : 'w-[260px]'
          }`}
        >
          <Sidebar
            collapsed={collapsed}
            onCollapsedChange={toggleCollapsed}
            onCreateSpace={() => setCreateOpen(true)}
          />
        </aside>

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>
      </div>

      <MobileSidebarDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreateSpace={() => {
          setDrawerOpen(false);
          setCreateOpen(true);
        }}
      />

      {createOpen ? (
        <CreateSpaceDialog
          onClose={() => setCreateOpen(false)}
          onCreated={(space) => {
            upsert(space);
            setCreateOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Revamp §2 — the three persistent areas (top bar, left navigation, main
 * workspace) plus the shared spaces store every surface reads from.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SpacesProvider>
      <ShellFrame>{children}</ShellFrame>
    </SpacesProvider>
  );
}

export { useSpaces };

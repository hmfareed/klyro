'use client';

import React, { Suspense } from 'react';
import { AppShell } from '@/components/spaces/shell/AppShell';
import { Skeleton } from '@/components/spaces/ui/States';

function RouteSkeleton() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-line-soft px-5 py-4">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-3 w-96" />
      </div>
      <div className="flex-1 space-y-2 p-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

/**
 * Shared body for every route group that renders the Spaces shell
 * (`/spaces`, `/projects`, `/settings`). Kept in one place so the three-region
 * layout can never drift between groups.
 */
export function ShellRouteLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <Suspense fallback={<RouteSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}

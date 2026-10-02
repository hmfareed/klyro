'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { TaskDetailModal } from '@/components/workspace/TaskDetailModal';
import { Loader2 } from 'lucide-react';

export default function WorkItemStandalonePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const rawId = String(params.id || '');

  const [task, setTask] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    if (!rawId) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/tasks/${encodeURIComponent(rawId)}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Work item not found');
        }
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        setTask(json.data || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load work item');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rawId]);

  useEffect(() => {
    fetch('/api/v1/workspaces')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const wsList = data?.data || [];
        const firstWs = wsList[0]?.id || wsList[0]?._id;
        if (firstWs) {
          fetch(`/api/v1/workspaces/${firstWs}/projects`)
            .then((pr) => (pr.ok ? pr.json() : null))
            .then((pj) => {
              if (pj?.data) setProjects(pj.data);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const handleUpdate = async (taskId: string, updates: Record<string, any>) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setTask(json.data);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDelete = async (taskId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}`, { method: 'DELETE' });
      if (res.ok) {
        router.push('/workspace');
      }
    } catch {
      // error handled in modal
    }
  };

  const handleDuplicate = async (taskId: string, opts?: Record<string, boolean>) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts || {}),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          router.push(`/work-items/${json.data.key || json.data.id || json.data._id}`);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleArchive = async (taskId: string, archived: boolean) => {
    await handleUpdate(taskId, { archivedAt: archived ? new Date().toISOString() : null });
  };

  const handleLeave = async (taskId: string) => {
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/leave`, { method: 'POST' });
      if (res.ok) {
        router.push('/workspace');
      }
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#0C66E4]" />
          <p className="text-xs font-semibold text-slate-500">Loading work item…</p>
        </div>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 dark:bg-zinc-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            !
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Unable to load work item</h2>
          <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
            {error || 'The work item may have been deleted or you may no longer have access.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => router.push('/workspace')}
              className="rounded-lg bg-[#0C66E4] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0B5BD3]"
            >
              Go to Workspace
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TaskDetailModal
      task={task}
      onClose={() => router.push('/workspace')}
      onUpdate={handleUpdate}
      onDelete={handleDelete}
      onDuplicate={handleDuplicate}
      onArchive={handleArchive}
      onLeave={handleLeave}
      onOpenTask={(t) => {
        router.push(`/work-items/${t.key || t.id || t._id}`);
      }}
      projects={projects}
    />
  );
}

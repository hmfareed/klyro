'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, FolderKanban, CheckSquare, X } from 'lucide-react';
import { Modal } from './ConfirmDialog';

/** §31 — projects associated with the team. */
export function TeamProjects({
  teamId,
  onOpenProject,
  onLinkTeam,
}: {
  teamId: string;
  onOpenProject?: (project: any) => void;
  onLinkTeam?: () => void;
}) {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unlinking, setUnlinking] = useState<any | null>(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/projects`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load projects');
      setProjects(json.data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (error) {
    return <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>;
  }

  if (projects.length === 0) {
    return (
      <div className="max-w-md mx-auto mt-10 text-center">
        <span className="inline-flex w-12 h-12 rounded-2xl bg-primary-soft items-center justify-center mb-3">
          <FolderKanban className="w-5 h-5 text-primary" />
        </span>
        <p className="text-sm font-bold text-slate-900">No projects linked yet</p>
        <p className="text-xs text-slate-500 mt-1">
          Teams own relationships, not separate projects. Link existing workspace projects to this team.
        </p>
        {onLinkTeam && (
          <button
            type="button"
            onClick={onLinkTeam}
            className="mt-4 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition"
          >
            Link a project
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {projects.map((p) => (
          <div
            key={p.id}
            className="group bg-white border border-line rounded-2xl p-4 hover:border-line-strong hover:shadow-sm transition-all duration-150"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => onOpenProject?.(p)}
                className="flex-1 min-w-0 text-left"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                    style={{ backgroundColor: p.color || '#6366f1' }}
                  >
                    {(p.key || p.name || 'P').slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-[13px] font-bold text-slate-900 truncate">{p.name}</span>
                </div>
                {p.description && (
                  <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                    {p.description}
                  </p>
                )}
              </button>
              <button
                type="button"
                onClick={() => setUnlinking(p)}
                aria-label={`Unlink ${p.name}`}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-rose-50 hover:text-rose-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3 text-[10px] font-semibold text-slate-400">
              <span className="flex items-center gap-1">
                <FolderKanban className="w-3 h-3" /> {p.counters?.members ?? 0} members
              </span>
              <span className="flex items-center gap-1">
                <CheckSquare className="w-3 h-3" /> {p.progress?.counts?.total ?? 0} tasks
              </span>
              {p.isPrimaryTeam && (
                <span className="ml-auto text-[10px] font-bold text-primary bg-primary-soft rounded-full px-2 py-0.5">
                  Primary team
                </span>
              )}
              {!p.isPrimaryTeam && p.teamRole && (
                <span className="ml-auto text-[10px] font-bold capitalize text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
                  {p.teamRole}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {unlinking && (
        <Modal
          title={`Unlink ${unlinking.name}?`}
          onClose={() => setUnlinking(null)}
          width="max-w-md"
          footer={
            <>
              <button
                type="button"
                onClick={() => setUnlinking(null)}
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch(`/api/v1/projects/${unlinking.id}/team/${teamId}`, {
                    method: 'DELETE',
                  });
                  setUnlinking(null);
                  if (res.ok) load();
                }}
                className="flex-1 py-2.5 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-xl text-xs font-bold transition"
              >
                Unlink
              </button>
            </>
          }
        >
          <p className="text-xs text-slate-600 leading-relaxed">
            The project stays in the workspace. Only its link to this team is removed.
          </p>
        </Modal>
      )}
    </>
  );
}

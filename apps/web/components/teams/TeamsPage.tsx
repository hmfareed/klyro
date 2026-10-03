'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Users, Loader2 } from 'lucide-react';
import { TeamCard } from './TeamCard';
import { CreateTeamDialog } from './CreateTeamDialog';
import { CreateOrgTeamDialog } from './CreateOrgTeamDialog';

const FILTERS = [
  { key: 'all', label: 'All Teams' },
  { key: 'mine', label: 'My Teams' },
  { key: 'managed', label: 'Teams I Manage' },
  { key: 'recent', label: 'Recently Viewed' },
] as const;

export interface TeamsDirectoryData {
  data: any[];
  mine: any[];
  other: any[];
  organizationId?: string | null;
  organizationName?: string;
  workspaceId?: string | null;
  workspaceName?: string;
  nextCursor: string | null;
}

/**
 * §4 — the workspace team directory. Search runs server-side (§6) and is
 * debounced; nothing is scanned client-side over the workspace dataset.
 */
export function TeamsPage({
  workspaceId,
  organizationId,
  onOpenTeam,
  canCreate = true,
}: {
  workspaceId?: string | null;
  organizationId?: string | null;
  onOpenTeam: (team: any) => void;
  /** Registry gate (team.create). Hides creation CTAs; directory stays browsable. */
  canCreate?: boolean;
}) {
  const [result, setResult] = useState<TeamsDirectoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'mine' | 'managed' | 'recent'>('all');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // §40 — the organization is canonical; workspaceId is the legacy scope.
  const scopeId = organizationId || workspaceId || null;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    if (!scopeId) {
      setResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      // §46 — organization-scoped callers use the organization route.
      const base = organizationId
        ? `/api/v1/organizations/${organizationId}/teams`
        : '/api/v1/teams';
      const params = new URLSearchParams({ filter });
      if (!organizationId && workspaceId) params.set('workspaceId', workspaceId);
      if (debounced.trim()) params.set('q', debounced.trim());
      const res = await fetch(`${base}?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not load teams');
      setResult(json.data);
    } catch (err: any) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [scopeId, workspaceId, organizationId, filter, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const { mine, other, data } = result || { mine: [], other: [], data: [] };
  const searching = debounced.trim().length > 0;
  const hasTeams = data.length > 0;
  const showSplit = !searching && filter === 'all';

  const sections = useMemo(() => {
    if (!showSplit) return [{ key: 'all', title: '', teams: data }];
    return [
      { key: 'mine', title: 'My Teams', teams: mine },
      { key: 'other', title: 'Other workspace teams', teams: other },
    ].filter((s) => s.teams.length > 0);
  }, [showSplit, data, mine, other]);

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* §5 — header */}
      <div className="px-8 pt-7 pb-5 border-b border-line-soft bg-white">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900">Teams</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Organize people around the work they do.
              {result?.organizationName ? ` · ${result.organizationName}` : result?.workspaceName ? ` · ${result.workspaceName}` : ''}
            </p>
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              disabled={!scopeId}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Create Team
            </button>
          )}
        </div>

        {/* §6/§7 — search + filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teams or members…"
              className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                  filter === f.key
                    ? 'bg-white text-primary shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto mt-16 text-center">
            <p className="text-sm font-bold text-slate-900">Could not load teams</p>
            <p className="text-xs text-slate-500 mt-1">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-3 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Try again
            </button>
          </div>
        ) : !scopeId ? (
          <EmptyState
            title="No workspace or organization"
            body="Teams live inside a workspace or organization. Select one to organize your people."
          />
        ) : !hasTeams ? (
          <EmptyState
            title={searching ? 'No matches' : 'No teams yet'}
            body={
              searching
                ? 'Try a different team name or a member’s name.'
                : 'Create your first team to group people around the work they do.'
            }
            action={
              !searching && canCreate ? (
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Team
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.key || 'all'}>
                {section.title && (
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                    {section.title}
                  </h2>
                )}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {section.teams.map((t) => (
                    <TeamCard key={t.id} team={t} onOpen={onOpenTeam} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {showCreate && organizationId ? (
        <CreateOrgTeamDialog
          organizationId={organizationId}
          onClose={() => setShowCreate(false)}
          onCreated={(team) => {
            load();
            if (team) onOpenTeam(team);
          }}
        />
      ) : showCreate && workspaceId ? (
        <CreateTeamDialog
          workspaceId={workspaceId}
          onClose={() => setShowCreate(false)}
          onCreated={(team) => {
            load();
            if (team) onOpenTeam(team);
          }}
        />
      ) : null}
    </div>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="max-w-md mx-auto mt-16 text-center">
      <span className="inline-flex w-12 h-12 rounded-2xl bg-primary-soft items-center justify-center mb-3">
        <Users className="w-5 h-5 text-primary" />
      </span>
      <p className="text-sm font-bold text-slate-900">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

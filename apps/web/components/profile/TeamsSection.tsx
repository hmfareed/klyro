'use client';

import React, { useEffect, useState } from 'react';
import { Plus, ArrowRight } from 'lucide-react';
import { CreateTeamModal } from './CreateTeamModal';
import { TeamMembersModal } from './TeamMembersModal';
import { cachedGet, invalidateCached } from '@/lib/cached-fetch';

/**
 * Teams shown on a profile (§21) — live membership data only,
 * filtered server-side to teams the viewer may see.
 */
export function TeamsSection({
  username,
  displayName,
  isSelf,
  viewerUsername,
}: {
  username: string;
  displayName: string;
  isSelf: boolean;
  viewerUsername?: string;
}) {
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [openTeam, setOpenTeam] = useState<any | null>(null);

  async function load() {
    setLoading(true);
    try {
      const json = await cachedGet(`/api/v1/users/${encodeURIComponent(username)}/teams`);
      setTeams(json.data || []);
    } catch {
      // teams are progressive enhancement
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  return (
    <div className="bg-white border border-[#EDF1F7] rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold">Teams</h3>
        <span className="flex items-center gap-2">
          {isSelf && (
            <button type="button" onClick={() => setShowCreate(true)} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8]">
              <Plus className="w-3.5 h-3.5" /> New team
            </button>
          )}
          {teams.length > 0 && <span className="text-[11px] text-slate-400">{teams.length}</span>}
        </span>
      </div>

      {loading ? (
        <p className="text-[11px] text-slate-400">Loading teams…</p>
      ) : teams.length === 0 ? (
        <div className="text-center py-4 px-4">
          <p className="text-xs font-bold">{isSelf ? 'No teams yet' : 'No visible teams'}</p>
          <p className="text-[11px] text-slate-400 mt-0.5 max-w-[240px] mx-auto">
            {isSelf
              ? 'Create a team and invite collaborators — it will appear here.'
              : `${displayName} will appear here once you share a team or workspace.`}
          </p>
          {isSelf && (
            <button type="button" onClick={() => setShowCreate(true)} className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 bg-[#2563EB] text-white rounded-xl text-[11px] font-bold">
              <Plus className="w-3.5 h-3.5" /> Create Team
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-2">
          {teams.map((t: any) => (
            <li key={t.id}>
              <button type="button" onClick={() => setOpenTeam(t)} className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50 transition text-left">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0" style={{ backgroundColor: t.color || '#2563EB' }}>
                  {(t.name || 'T').slice(0, 1).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold truncate">{t.name}</span>
                  <span className="block text-[11px] text-slate-400 truncate">
                    {t.counters?.members ?? 1} members{t.workspaceName ? ` · ${t.workspaceName}` : ''}{t.myRole ? ` · ${t.myRole}` : ''}
                  </span>
                </span>
                {t.previewAvatars?.length > 0 && (
                  <span className="flex -space-x-1.5 flex-shrink-0">
                    {t.previewAvatars.slice(0, 3).map((av: string, i: number) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={i} src={av} alt="" className="w-6 h-6 rounded-full object-cover border-2 border-white bg-slate-100" />
                    ))}
                  </span>
                )}
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {showCreate && (
        <CreateTeamModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            invalidateCached(`/api/v1/users/${encodeURIComponent(username)}/teams`);
            load();
          }}
        />
      )}
      {openTeam && (
        <TeamMembersModal
          team={openTeam}
          viewerUsername={viewerUsername}
          onClose={() => setOpenTeam(null)}
          onChanged={() => {
            invalidateCached(`/api/v1/users/${encodeURIComponent(username)}/teams`);
            load();
          }}
        />
      )}
    </div>
  );
}

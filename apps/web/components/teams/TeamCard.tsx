'use client';

import React from 'react';
import { Users, Lock, ArrowRight } from 'lucide-react';
import { TeamBadge } from './TeamIcon';

const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};

/** §8 — team card. Styling per §67. */
export function TeamCard({
  team,
  onOpen,
}: {
  team: any;
  onOpen?: (team: any) => void;
}) {
  const members = team.counters?.members ?? 0;
  const projects = team.counters?.projects ?? 0;
  const avatars: string[] = Array.isArray(team.previewAvatars) ? team.previewAvatars : [];
  const overflow = Math.max(0, members - avatars.length);

  return (
    <button
      type="button"
      onClick={() => onOpen?.(team)}
      className="group text-left bg-white border border-[#E5EAF2] rounded-2xl p-5 hover:border-[#CBD5E1] hover:shadow-sm hover:-translate-y-0.5 transition-all duration-150 w-full"
    >
      <div className="flex items-start gap-3">
        <TeamBadge team={team} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold text-slate-900 truncate">{team.name}</h3>
            {team.visibility === 'private' && (
              <Lock className="w-3 h-3 text-slate-400 flex-shrink-0" aria-label="Private team" />
            )}
          </div>
          {team.myRole && (
            <span className="inline-block mt-0.5 text-[10px] font-semibold text-[#2563EB]">
              {ROLE_LABEL[team.myRole] || team.myRole}
            </span>
          )}
        </div>
        <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#2563EB] transition flex-shrink-0 mt-1" />
      </div>

      <p className="mt-3 text-[11px] text-slate-500 leading-relaxed line-clamp-2 min-h-[2.2em]">
        {team.description || 'No description yet.'}
      </p>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center">
          {avatars.length > 0 ? (
            <span className="flex -space-x-1.5">
              {avatars.slice(0, 4).map((av, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  src={av}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover border-2 border-white bg-slate-100"
                />
              ))}
            </span>
          ) : (
            <span className="w-6 h-6 rounded-full bg-slate-100 border-2 border-white" />
          )}
          {overflow > 0 && (
            <span className="ml-1 text-[10px] font-semibold text-slate-400">+{overflow}</span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-400">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {members} {members === 1 ? 'member' : 'members'}
          </span>
          <span>{projects} {projects === 1 ? 'project' : 'projects'}</span>
        </div>
      </div>
    </button>
  );
}

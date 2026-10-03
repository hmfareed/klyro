'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Users2,
  Plus,
  Search,
  Loader2,
  UserPlus,
  Shield,
  Layers,
  Check,
  X,
  Mail,
  User,
} from 'lucide-react';
import { TeamIcon } from '@/components/teams/TeamIcon';
import { CreateSubTeamDialog } from '../dialogs/CreateSubTeamDialog';

interface SubTeam {
  id: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  myRole?: string | null;
  memberCount: number;
  memberAvatars: string[];
}

export function SpaceTeamsView({
  spaceId,
  spaceName,
  canManage = true,
}: {
  spaceId: string;
  spaceName?: string;
  canManage?: boolean;
}) {
  const [teams, setTeams] = useState<SubTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [inviteModalTeam, setInviteModalTeam] = useState<SubTeam | null>(null);

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/projects/${spaceId}/teams`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Failed to load sub-teams');
      }
      setTeams(json.data || []);
    } catch (err: any) {
      setError(err.message || 'Could not load teams');
    } finally {
      setLoading(false);
    }
  }, [spaceId]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const filteredTeams = teams.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5 border-b border-[#EDF1F7] dark:border-zinc-800">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users2 className="w-5 h-5 text-[#0C66E4]" />
            Sub-Teams
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Divide {spaceName || 'this space'} into focused teams like Frontend and Backend.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-semibold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Sub-Team
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      {teams.length > 0 && (
        <div className="px-6 py-3 border-b border-[#EDF1F7] dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/50">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter teams..."
              className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0C66E4]"
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-6">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : error ? (
          <div className="max-w-md mx-auto py-12 text-center">
            <p className="text-xs font-semibold text-red-500">{error}</p>
            <button
              type="button"
              onClick={loadTeams}
              className="mt-3 px-3 py-1.5 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-zinc-800 transition"
            >
              Try again
            </button>
          </div>
        ) : teams.length === 0 ? (
          <div className="max-w-md mx-auto py-16 text-center space-y-3">
            <span className="inline-flex w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 items-center justify-center text-[#0C66E4]">
              <Users2 className="w-6 h-6" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">No sub-teams yet</p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto leading-relaxed">
                Create teams like <strong>Frontend</strong>, <strong>Backend</strong>, or <strong>Design</strong> to organize space members and assign work items to specific teams.
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Create your first sub-team
              </button>
            )}
          </div>
        ) : filteredTeams.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No sub-teams match &ldquo;{search}&rdquo;
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTeams.map((team) => (
              <div
                key={team.id}
                className="group relative flex flex-col justify-between p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#0C66E4] transition shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white shadow-sm"
                      style={{ backgroundColor: team.color || '#2563EB' }}
                    >
                      <TeamIcon icon={team.icon || 'code'} className="w-5 h-5" />
                    </div>
                    {team.myRole && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize bg-blue-50 dark:bg-blue-950/50 text-[#0C66E4] border border-blue-100 dark:border-blue-900/50">
                        {team.myRole}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0C66E4] transition">
                    {team.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed min-h-[32px]">
                    {team.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {team.memberAvatars.length > 0 ? (
                      <div className="flex -space-x-1.5 overflow-hidden">
                        {team.memberAvatars.slice(0, 4).map((av, idx) => (
                          <img
                            key={idx}
                            src={av}
                            alt="member avatar"
                            className="inline-block h-5 w-5 rounded-full ring-2 ring-white dark:ring-zinc-900 object-cover"
                          />
                        ))}
                      </div>
                    ) : null}
                    <span className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
                      {team.memberCount} member{team.memberCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setInviteModalTeam(team)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0C66E4] dark:text-[#579DFF] hover:underline"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Invite
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <CreateSubTeamDialog
          spaceId={spaceId}
          spaceName={spaceName}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            loadTeams();
          }}
        />
      )}

      {/* Quick Invite Modal */}
      {inviteModalTeam && (
        <QuickInviteDialog
          team={inviteModalTeam}
          onClose={() => setInviteModalTeam(null)}
          onInvited={() => {
            loadTeams();
          }}
        />
      )}
    </div>
  );
}

function QuickInviteDialog({
  team,
  onClose,
  onInvited,
}: {
  team: SubTeam;
  onClose: () => void;
  onInvited?: () => void;
}) {
  const [chips, setChips] = useState<string[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const addChip = (val: string) => {
    const trimmed = val.trim().replace(/^,/, '').replace(/,$/, '').trim();
    if (!trimmed) return;
    if (!chips.includes(trimmed)) setChips((prev) => [...prev, trimmed]);
    setInputVal('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addChip(inputVal);
    } else if (e.key === 'Backspace' && !inputVal && chips.length > 0) {
      setChips((prev) => prev.slice(0, -1));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalInvites = [...chips];
    if (inputVal.trim()) {
      const remaining = inputVal.trim();
      if (!finalInvites.includes(remaining)) finalInvites.push(remaining);
    }
    if (finalInvites.length === 0) {
      setError('Please enter at least one email or @username');
      return;
    }

    setSending(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`/api/v1/teams/${team.id}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invites: finalInvites, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to send invites');

      const count = json.data?.length || finalInvites.length;
      setSuccess(`Sent ${count} invitation${count === 1 ? '' : 's'}.`);
      onInvited?.();
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Invite to {team.name}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Invite by email or @username.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          {error && <div className="p-2.5 bg-red-50 text-red-600 rounded-xl text-xs">{error}</div>}
          {success && (
            <div className="p-2.5 bg-green-50 text-green-700 rounded-xl text-xs flex items-center gap-1.5 font-medium">
              <Check className="w-4 h-4" /> {success}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Emails or @usernames
            </label>
            <div className="border border-slate-200 dark:border-zinc-800 rounded-xl p-2 min-h-[70px] flex flex-wrap items-center gap-1.5 focus-within:border-[#0C66E4] dark:bg-zinc-800">
              {chips.map((chip, idx) => {
                const isMail = chip.includes('@') && chip.includes('.');
                return (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200"
                  >
                    {isMail ? <Mail className="w-3 h-3 text-slate-400" /> : <User className="w-3 h-3 text-slate-400" />}
                    <span>{chip}</span>
                    <button
                      type="button"
                      onClick={() => setChips((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
              <input
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => addChip(inputVal)}
                placeholder={chips.length === 0 ? 'e.g. dev@example.com, @alex' : 'Add more...'}
                className="flex-1 min-w-[150px] text-xs outline-none bg-transparent dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-zinc-300">Role in team</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'member' | 'admin')}
              className="border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1 text-xs dark:bg-zinc-800 dark:text-white focus:outline-none focus:border-[#0C66E4]"
            >
              <option value="member">Member</option>
              <option value="admin">Team Lead (Admin)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || (chips.length === 0 && !inputVal.trim())}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0C66E4] hover:bg-[#0052CC] text-white rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Send Invitations
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

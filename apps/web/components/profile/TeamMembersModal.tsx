'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { KlyroAvatar } from './KlyroAvatar';

const ROLE_BADGE: Record<string, string> = {
  owner: 'bg-violet-50 text-violet-600 border-violet-100',
  admin: 'bg-blue-50 text-[#2563EB] border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
};

export function TeamMembersModal({
  team,
  viewerUsername,
  onClose,
  onChanged,
}: {
  team: any;
  viewerUsername?: string;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [members, setMembers] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [myRole, setMyRole] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const privileged = myRole === 'owner' || myRole === 'admin';
  const isMember = members.some((m: any) => m.user?.username === viewerUsername);

  async function load() {
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([
        fetch(`/api/v1/teams/${team.id}/members`),
        fetch(`/api/v1/teams/${team.id}`),
      ]);
      const mJson = await mRes.json();
      if (mRes.ok) setMembers(mJson.data || []);
      const tJson = await tRes.json();
      if (tRes.ok) {
        setMyRole(tJson.data?.myRole || null);
        if (tJson.data?.myRole === 'owner' || tJson.data?.myRole === 'admin') {
          const iRes = await fetch(`/api/v1/teams/${team.id}/invitations`);
          const iJson = await iRes.json();
          if (iRes.ok) setInvites(iJson.data || []);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team.id]);

  async function cancelInvite(id: string) {
    setInvites((prev) => prev.filter((i) => i.id !== id));
    try {
      await fetch(`/api/v1/teams/${team.id}/invitations/${id}`, { method: 'DELETE' });
    } catch {
      load();
    }
  }

  async function leave() {
    setLeaving(true);
    try {
      const res = await fetch(`/api/v1/teams/${team.id}/leave`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Leave failed');
      onChanged?.();
      onClose();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLeaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: team.color || '#2563EB' }}>
            {(team.name || 'T').slice(0, 1).toUpperCase()}
          </span>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold truncate">{team.name}</h3>
            <p className="text-[11px] text-slate-400">{team.counters?.members ?? members.length} members{team.workspaceName ? ` · ${team.workspaceName}` : ''}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {loading ? (
            <p className="text-xs text-slate-400 text-center py-8">Loading members…</p>
          ) : (
            members.map((m: any) => (
              <div key={m.id} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50">
                <KlyroAvatar user={m.user} size="sm" />
                <Link href={`/u/${m.user?.username}`} className="flex-1 min-w-0" onClick={onClose}>
                  <div className="text-xs font-semibold truncate">{m.user?.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">@{m.user?.username}</div>
                </Link>
                <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${ROLE_BADGE[m.role] || ROLE_BADGE.member}`}>
                  {m.role}
                </span>
              </div>
            ))
          )}

          {privileged && invites.length > 0 && (
            <div className="pt-2">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1">Pending invitations</p>
              {invites.map((i: any) => (
                <div key={i.id} className="flex items-center gap-3 px-2 py-2 rounded-xl bg-amber-50/50">
                  <KlyroAvatar user={i.invitedUser} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold truncate">{i.invitedUser?.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">Invited as {i.role}</div>
                  </div>
                  <button type="button" onClick={() => cancelInvite(i.id)} className="px-2.5 py-1 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-500 hover:text-rose-600">
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {isMember && (
          <div className="p-3 border-t border-slate-100">
            <button type="button" onClick={leave} disabled={leaving} className="w-full py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:border-rose-200 transition disabled:opacity-60">
              {leaving ? 'Leaving…' : 'Leave Team'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

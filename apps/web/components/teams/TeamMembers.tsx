'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MoreHorizontal, Loader2, Search, Check } from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';
import { ConfirmDialog } from './ConfirmDialog';

const ROLE_BADGE: Record<string, string> = {
  owner: 'bg-amber-50 text-amber-700 border-amber-100',
  admin: 'bg-blue-50 text-[#2563EB] border-blue-100',
  member: 'bg-slate-100 text-slate-500 border-slate-200',
};

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', hint: 'Can invite and manage ordinary members.' },
  { value: 'member', label: 'Member', hint: 'Can view the team and collaborate.' },
] as const;

/** §19/§20 — team member table with role management. */
export function TeamMembers({
  teamId,
  myRole,
  onChanged,
}: {
  teamId: string;
  myRole: string | null;
  onChanged?: () => void;
}) {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [removing, setRemoving] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const canManage = myRole === 'owner' || myRole === 'admin';
  const isOwner = myRole === 'owner';

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/members`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load members');
      setMembers(json.data || []);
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

  async function changeRole(userId: string, role: 'admin' | 'member') {
    setBusy(true);
    setOpenMenu(null);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/members/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not change role');
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const filtered = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${m.user?.name || ''} ${m.user?.username || ''}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search members…"
          className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
        />
      </div>

      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-12">No members to show.</p>
      ) : (
        <>
          {/* Desktop table (§19). Table becomes cards on mobile (§65). */}
          <div className="hidden md:block bg-white border border-[#E5EAF2] rounded-2xl overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-[#EDF1F7] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Person</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 w-10" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id} className="border-b border-[#F4F7FB] last:border-0 hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/u/${m.user?.username}`} className="flex items-center gap-3 min-w-0 group">
                        <KlyroAvatar user={m.user} size="sm" />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-slate-800 group-hover:text-[#2563EB] truncate">
                            {m.user?.name || 'Unknown'}
                          </span>
                          <span className="block text-[11px] text-slate-400 truncate">
                            @{m.user?.username}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${ROLE_BADGE[m.role] || ROLE_BADGE.member}`}
                      >
                        {m.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage && m.role !== 'owner' && (
                        <div className="relative inline-block">
                          <button
                            type="button"
                            onClick={() => setOpenMenu(openMenu === m.user?.id ? null : m.user?.id)}
                            aria-label="Member actions"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                          {openMenu === m.user?.id && (
                            <MemberMenu
                              member={m}
                              isOwner={isOwner}
                              busy={busy}
                              onChangeRole={(role) => changeRole(m.user.id, role)}
                              onRemove={() => {
                                setOpenMenu(null);
                                setRemoving(m);
                              }}
                            />
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden space-y-2">
            {filtered.map((m) => (
              <li key={m.id} className="bg-white border border-[#E5EAF2] rounded-2xl p-4 flex items-center gap-3">
                <KlyroAvatar user={m.user} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{m.user?.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">@{m.user?.username}</p>
                </div>
                <span
                  className={`inline-block text-[10px] font-bold border rounded-full px-2 py-0.5 capitalize ${ROLE_BADGE[m.role] || ROLE_BADGE.member}`}
                >
                  {m.role}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.user?.name} from this team?`}
          body="They will lose access to this team's resources. Their workspace account, projects, tasks and comments are not deleted."
          confirmLabel="Remove"
          destructive
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const res = await fetch(`/api/v1/teams/${teamId}/members/${removing.user.id}`, {
              method: 'DELETE',
            });
            const json = await res.json();
            setRemoving(null);
            if (!res.ok) {
              setError(json.error || 'Could not remove member');
              return;
            }
            await load();
            onChanged?.();
          }}
        />
      )}
    </div>
  );
}

function MemberMenu({
  member,
  isOwner,
  busy,
  onChangeRole,
  onRemove,
}: {
  member: any;
  isOwner: boolean;
  busy: boolean;
  onChangeRole: (role: 'admin' | 'member') => void;
  onRemove: () => void;
}) {
  // §54 — an admin cannot change or remove another admin.
  const locked = !isOwner && member.role === 'admin';

  return (
    <div className="absolute right-0 z-20 mt-1 w-56 bg-white border border-[#E5EAF2] rounded-xl shadow-lg py-1 text-left">
      <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Change role
      </p>
      {ROLE_OPTIONS.map((opt) => {
        const active = member.role === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={locked || busy || active}
            onClick={() => onChangeRole(opt.value)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition text-left"
          >
            <span className="flex-1 min-w-0">
              <span className="block font-semibold">{opt.label}</span>
              <span className="block text-[10px] text-slate-400 truncate">{opt.hint}</span>
            </span>
            {active && <Check className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />}
          </button>
        );
      })}
      <div className="my-1 border-t border-[#EDF1F7]" />
      <button
        type="button"
        disabled={locked || busy}
        onClick={onRemove}
        className="w-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed transition text-left"
      >
        Remove from team
      </button>
      {locked && (
        <p className="px-3 pb-1.5 text-[10px] text-slate-400">Only the owner can do this.</p>
      )}
    </div>
  );
}

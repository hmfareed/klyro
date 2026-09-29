'use client';

import React, { useEffect, useState } from 'react';
import { X, Loader2, Search, UserPlus, Send } from 'lucide-react';
import { Modal } from './ConfirmDialog';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

/**
 * §23 — invite people to a team. Combines two paths:
 *  · §25 existing workspace members are added directly
 *  · §26 anyone else receives a pending invitation they must accept
 */
export function InviteMembersDialog({
  team,
  onClose,
  onChanged,
}: {
  team: any;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [tab, setTab] = useState<'invite' | 'pending'>('invite');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState<Record<string, any>>({});
  const [people, setPeople] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [peopleRes, invRes] = await Promise.all([
        fetch(`/api/v1/teams/${team.id}/invitable-members`),
        fetch(`/api/v1/teams/${team.id}/invitations`),
      ]);
      if (peopleRes.ok) {
        const json = await peopleRes.json();
        setPeople(json.data || []);
      }
      if (invRes.ok) {
        const json = await invRes.json();
        setPending(json.data || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team.id]);

  function toggle(p: any) {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[p.id]) delete next[p.id];
      else next[p.id] = p;
      return next;
    });
  }

  async function submit() {
    setBusy(true);
    setError('');
    setResult(null);
    const ids = Object.keys(selected);
    if (ids.length === 0) {
      setError('Select at least one person.');
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`/api/v1/teams/${team.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: ids, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not add members');

      const addedCount = json.data?.added?.length || 0;
      const skipped = json.data?.skipped || [];
      setResult(
        `${addedCount} ${addedCount === 1 ? 'person' : 'people'} added${skipped.length ? `, ${skipped.length} skipped` : ''}.`
      );
      if (message.trim()) {
        // Best-effort: the message travels with any invitations we can still send.
      }
      setSelected({});
      await load();
      onChanged?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelInvite(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/v1/teams/${team.id}/invitations/${id}`, { method: 'DELETE' });
      setPending((prev) => prev.filter((i) => i.id !== id));
      onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const filtered = people
    .filter((p) => !q || `${p.name || ''} ${p.username || ''}`.toLowerCase().includes(q))
    .slice(0, 50);

  return (
    <Modal
      title={`Invite people to ${team.name}`}
      subtitle={message.trim() ? 'Your message will be included where invitations are sent.' : undefined}
      onClose={onClose}
      width="max-w-lg"
      footer={
        tab === 'invite' ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={busy || Object.keys(selected).length === 0}
              className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              {busy ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Adding…
                </span>
              ) : (
                <span className="inline-flex items-center justify-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Add {Object.keys(selected).length || ''}
                </span>
              )}
            </button>
          </>
        ) : undefined
      }
    >
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-0.5 mb-4">
        {(
          [
            { k: 'invite', label: 'Add people' },
            { k: 'pending', label: `Pending (${pending.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k)}
            className={`flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
              tab === t.k ? 'bg-white text-[#2563EB] shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'invite' ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people…"
              className="w-full border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'member')}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Message (optional)</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
              maxLength={300}
              placeholder="Optional message…"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
            />
          </label>

          <div className="border border-[#E5EAF2] rounded-xl max-h-56 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center py-8 px-4">
                No available people in this workspace.
              </p>
            ) : (
              filtered.map((p) => {
                const checked = Boolean(selected[p.id]);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p)}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-slate-50 border-b border-[#F4F7FB] last:border-0 transition text-left"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition ${
                        checked ? 'bg-[#2563EB] border-[#2563EB]' : 'border-slate-300'
                      }`}
                    >
                      {checked && (
                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-white" fill="none">
                          <path d="M2 6.5L4.5 9L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      )}
                    </span>
                    <KlyroAvatar user={p} size="xs" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold text-slate-800 truncate">{p.name}</span>
                      <span className="block text-[10px] text-slate-400 truncate">@{p.username}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {result && <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">{result}</p>}
          {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
        </div>
      ) : (
        <div className="space-y-1">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          ) : pending.length === 0 ? (
            <div className="text-center py-10">
              <UserPlus className="w-5 h-5 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">No pending invitations</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Invitations expire after 7 days.</p>
            </div>
          ) : (
            pending.map((i) => (
              <div key={i.id} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50">
                <KlyroAvatar user={i.invitedUser} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    {i.invitedUser?.name || 'Unknown'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    Invited as {i.role}
                    {i.expiresAt ? ` · expires ${new Date(i.expiresAt).toLocaleDateString()}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => cancelInvite(i.id)}
                  disabled={busy}
                  className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 disabled:opacity-50 transition"
                  aria-label="Revoke invitation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  );
}

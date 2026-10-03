'use client';

import React, { useEffect, useState } from 'react';
import { X, Loader2, Search, UserPlus, Send, Mail } from 'lucide-react';
import { Modal } from './ConfirmDialog';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

/**
 * §23 — invite people to a team. Combines two paths:
 *  · §25 existing workspace/org members are invited or added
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
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [searching, setSearching] = useState(false);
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

  // Debounced server-side search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/teams/${team.id}/invitable-members?q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok) {
          const json = await res.json();
          setSearchResults(json.data || []);
        } else {
          setSearchResults([]);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, team.id]);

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

    const selectedItems = Object.values(selected);
    if (selectedItems.length === 0) {
      setError('Select or enter at least one person to invite.');
      setBusy(false);
      return;
    }

    const invites = selectedItems.map((p: any) => p.email || p.username || p.id);

    try {
      const res = await fetch(`/api/v1/teams/${team.id}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invites,
          role,
          message: message.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        // Fallback to direct member add if /invites endpoint is not available
        if (res.status === 404) {
          const ids = selectedItems.map((p: any) => p.id).filter((id: string) => !id.includes('@'));
          const addRes = await fetch(`/api/v1/teams/${team.id}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userIds: ids, role }),
          });
          const addJson = await addRes.json();
          if (!addRes.ok) throw new Error(addJson.error?.message || addJson.error || 'Could not add members');
          const addedCount = addJson.data?.added?.length || 0;
          setResult(`${addedCount} ${addedCount === 1 ? 'person' : 'people'} added.`);
          setSelected({});
          await load();
          onChanged?.();
          return;
        }
        throw new Error(json.error?.message || json.error || 'Could not send invitations');
      }

      const outcomes = (json.data || []) as any[];
      const invitedCount = outcomes.filter((o) => o.status === 'invited').length;
      const alreadyMemberCount = outcomes.filter((o) => o.status === 'already_member').length;
      const alreadyInvitedCount = outcomes.filter((o) => o.status === 'already_invited').length;
      const skippedCount = outcomes.filter((o) => o.status === 'skipped').length;

      if (invitedCount > 0) {
        const parts = [`${invitedCount} invitation${invitedCount === 1 ? '' : 's'} sent.`];
        if (alreadyMemberCount) parts.push(`${alreadyMemberCount} already in team.`);
        if (alreadyInvitedCount) parts.push(`${alreadyInvitedCount} already pending.`);
        if (skippedCount) parts.push(`${skippedCount} skipped.`);
        setResult(parts.join(' '));
        setSelected({});
        setQuery('');
        setSearchResults(null);
        await load();
        onChanged?.();
      } else {
        const reasons = outcomes
          .map((o) =>
            o.reason ||
            (o.status === 'already_member'
              ? `${o.input} is already in the team`
              : `${o.input} already has a pending invitation`)
          )
          .filter(Boolean);
        setError(reasons.join('. ') || 'No invitations could be sent.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to send invitations');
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

  const trimmedQuery = query.trim().replace(/^@/, '');
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedQuery);
  const displayList = searchResults !== null ? searchResults : people;
  const hasExactMatch = displayList.some(
    (p) =>
      p.username?.toLowerCase() === trimmedQuery.toLowerCase() ||
      p.email?.toLowerCase() === trimmedQuery.toLowerCase() ||
      p.id === trimmedQuery
  );
  const isAlreadySelected = Boolean(selected[trimmedQuery]);
  const canDirectInvite = trimmedQuery.length >= 2 && !hasExactMatch && !isAlreadySelected;

  function addDirectInvite() {
    if (!canDirectInvite) return;
    const directItem = {
      id: trimmedQuery,
      name: trimmedQuery,
      username: trimmedQuery,
      email: looksLikeEmail ? trimmedQuery : undefined,
      isDirect: true,
    };
    setSelected((prev) => ({ ...prev, [trimmedQuery]: directItem }));
    setQuery('');
    setSearchResults(null);
  }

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
              className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-sm"
            >
              {busy ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending…
                </span>
              ) : (
                <span className="inline-flex items-center justify-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Invite {Object.keys(selected).length || ''}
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
              tab === t.k ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'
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
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canDirectInvite) {
                  e.preventDefault();
                  addDirectInvite();
                }
              }}
              placeholder="Search by name, @username, or email…"
              className="w-full border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs font-medium focus:outline-none focus:border-primary"
            />
            {searching && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 animate-spin" />
            )}
          </div>

          {/* Selected pills */}
          {Object.keys(selected).length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 border border-slate-200/80 rounded-xl max-h-24 overflow-y-auto">
              {Object.values(selected).map((p: any) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-0.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 shadow-sm"
                >
                  <KlyroAvatar user={p} size="xs" />
                  <span className="truncate max-w-[130px] font-semibold text-[11px]">
                    {p.name || p.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(p)}
                    className="text-slate-400 hover:text-rose-500 rounded p-0.5 transition"
                    aria-label="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Role</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'member')}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary"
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
              placeholder="Optional message with invitation…"
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-primary resize-none"
            />
          </label>

          <div className="border border-line rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
            {/* Direct invite prompt button if typed query isn't an exact result */}
            {canDirectInvite && (
              <button
                type="button"
                onClick={addDirectInvite}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-primary/5 hover:bg-primary/10 text-left transition"
              >
                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary">
                  {looksLikeEmail ? <Mail className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="block text-xs font-bold text-primary truncate">
                    Invite “{query.trim()}”
                  </span>
                  <span className="block text-[10px] text-slate-500">
                    Send invitation via {looksLikeEmail ? 'email' : 'username'}
                  </span>
                </div>
              </button>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-8 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
            ) : displayList.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center py-8 px-4">
                {query.trim()
                  ? 'No registered users match your search. You can invite them using the button above.'
                  : 'No available people in this workspace. Search by username or email to invite someone.'}
              </p>
            ) : (
              displayList.map((p) => {
                const checked = Boolean(selected[p.id]);
                const isPending = Boolean(p.isPending);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isPending}
                    onClick={() => !isPending && toggle(p)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-left transition ${
                      isPending ? 'opacity-60 bg-slate-50/50 cursor-not-allowed' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition ${
                        checked ? 'bg-primary border-primary' : 'border-slate-300'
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
                      <span className="block text-[10px] text-slate-400 truncate">
                        @{p.username}
                        {p.email && ` · ${p.email}`}
                      </span>
                    </span>
                    {isPending && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
                        Pending
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {result && <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 font-medium">{result}</p>}
          {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2 font-medium">{error}</p>}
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
                    {i.invitedUser?.name || i.invitedUser?.email || 'Unknown'}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {i.invitedUser?.email && i.invitedUser?.email !== i.invitedUser?.name ? `${i.invitedUser.email} · ` : ''}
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

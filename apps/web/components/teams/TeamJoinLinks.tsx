'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Link2, Copy, Check, RefreshCw, Loader2, Plus, Ban, Users, Clock } from 'lucide-react';
import { Modal } from '@/components/teams/ConfirmDialog';

/**
 * §20 — Team Join Link management.
 * The raw token is shown only in the response that created/regenerated it;
 * it can never be recovered afterwards, which is why the UI says so.
 */
export function TeamJoinLinkPanel({ teamId, teamName }: { teamId: string; teamName?: string }) {
  const [links, setLinks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-links`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load join links');
      setLinks(json.data || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  async function create(mode: 'DIRECT' | 'REQUEST', role: 'admin' | 'member', expiry: string) {
    setBusyId('create');
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, role, expiry }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create link');
      setFreshUrl(`${window.location.origin}${json.data.url}`);
      setShowCreate(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function regenerate(linkId: string) {
    setBusyId(linkId);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-links/${linkId}`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not regenerate');
      setFreshUrl(`${window.location.origin}${json.data.url}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function disable(linkId: string) {
    setBusyId(linkId);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-links/${linkId}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not disable link');
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  function copy() {
    if (!freshUrl) return;
    navigator.clipboard?.writeText(freshUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Team join link</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Anyone with an active link can join {teamName ? ` ${teamName}` : ' this team'}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold transition"
        >
          <Plus className="w-3.5 h-3.5" /> Create link
        </button>
      </div>

      {error && (
        <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {freshUrl && (
        <div className="border border-[#2563EB]/30 bg-[#EFF6FF] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[#2563EB] mb-2">
            Copy this now — it is shown only once and cannot be recovered.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 text-[11px] text-slate-700 bg-white rounded-lg px-2.5 py-2 truncate">
              {freshUrl}
            </code>
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#2563EB] text-white rounded-lg text-[11px] font-bold transition"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8 text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
      ) : links.length === 0 ? (
        <p className="text-[11px] text-slate-400 text-center py-6 bg-slate-50 rounded-xl">
          No join links yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {links.map((l) => (
            <li
              key={l.id}
              className="flex items-center gap-3 px-3 py-2.5 border border-[#E5EAF2] rounded-xl"
            >
              <span className="flex-shrink-0 text-slate-400">
                {l.mode === 'REQUEST' ? <Users className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800">
                  {l.mode === 'REQUEST' ? 'Request to join' : 'Direct join'} · joins as {l.role}
                </p>
                <p className="text-[10px] text-slate-400 flex items-center gap-1">
                  {l.isActive ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                    </>
                  ) : l.disabledAt ? (
                    'Disabled'
                  ) : (
                    'Expired'
                  )}
                  {l.expiresAt ? ` · expires ${new Date(l.expiresAt).toLocaleDateString()}` : ' · never expires'}
                  {l.useCount ? ` · used ${l.useCount}×` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => regenerate(l.id)}
                disabled={busyId === l.id}
                aria-label="Regenerate link"
                title="Regenerate (invalidates the previous link)"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyId === l.id ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => disable(l.id)}
                disabled={busyId === l.id || !l.isActive}
                aria-label="Disable link"
                className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 disabled:opacity-30"
              >
                <Ban className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {showCreate && (
        <CreateJoinLinkDialog
          teamName={teamName}
          busy={busyId === 'create'}
          onClose={() => setShowCreate(false)}
          onCreate={create}
        />
      )}
    </div>
  );
}

function CreateJoinLinkDialog({
  teamName,
  busy,
  onClose,
  onCreate,
}: {
  teamName?: string;
  busy: boolean;
  onClose: () => void;
  onCreate: (mode: 'DIRECT' | 'REQUEST', role: 'admin' | 'member', expiry: string) => void;
}) {
  const [mode, setMode] = useState<'DIRECT' | 'REQUEST'>('DIRECT');
  const [role, setRole] = useState<'admin' | 'member'>('member');
  const [expiry, setExpiry] = useState<'never' | '7d' | '30d'>('never');

  return (
    <Modal
      title="Create team join link"
      subtitle={teamName ? `Anyone with this link can join ${teamName}.` : undefined}
      onClose={onClose}
      footer={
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
            onClick={() => onCreate(mode, role, expiry)}
            disabled={busy}
            className="flex-1 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
          >
            {busy ? 'Creating…' : 'Create link'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-slate-600">Join mode</legend>
          {(
            [
              { v: 'DIRECT', label: 'Direct join', hint: 'Anyone with the link joins immediately.' },
              {
                v: 'REQUEST',
                label: 'Request to join',
                hint: 'A team admin must approve each person.',
              },
            ] as const
          ).map((o) => (
            <label
              key={o.v}
              className={`flex items-start gap-2.5 border rounded-xl px-3 py-2.5 cursor-pointer transition ${
                mode === o.v ? 'border-[#2563EB] bg-[#EFF6FF]' : 'border-slate-200'
              }`}
            >
              <input
                type="radio"
                name="join-mode"
                checked={mode === o.v}
                onChange={() => setMode(o.v)}
                className="mt-0.5 accent-[#2563EB]"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-slate-700">{o.label}</span>
                <span className="block text-[10px] text-slate-400">{o.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-600 space-y-1">
            <span>Joins as</span>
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
            <span>Expiration</span>
            <select
              value={expiry}
              onChange={(e) => setExpiry(e.target.value as any)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
            >
              <option value="never">Never</option>
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
            </select>
          </label>
        </div>

        <p className="text-[10px] text-slate-400 flex items-start gap-1.5">
          <Clock className="w-3 h-3 mt-0.5 flex-shrink-0" />
          The link uses a cryptographically random token. Only its hash is stored, so it can never be
          shown again after creation.
        </p>
      </div>
    </Modal>
  );
}

/** §52 — pending join requests awaiting approval. */
export function TeamJoinRequests({ teamId }: { teamId: string }) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-requests`);
      const json = await res.json();
      if (res.ok) setRequests(json.data || []);
      setError(res.ok ? '' : json.error || 'Could not load join requests');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    load();
  }, [load]);

  async function review(requestId: string, action: 'approve' | 'reject') {
    setBusy(requestId + action);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/join-requests/${requestId}/${action}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not review request');
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6 text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
      </div>
    );
  }

  if (error) {
    return <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>;
  }

  if (requests.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-bold text-slate-900 mb-2">Join requests</h3>
      <ul className="space-y-2">
        {requests.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-3 px-3 py-2.5 border border-amber-200 bg-amber-50/40 rounded-xl"
          >
            {r.user?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={r.user.avatarUrl}
                alt=""
                className="w-8 h-8 rounded-full object-cover border border-white flex-shrink-0"
              />
            ) : (
              <span className="w-8 h-8 rounded-full bg-slate-200 flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {r.user?.name || 'Unknown'}{' '}
                <span className="text-slate-400 font-normal">@{r.user?.username}</span>
              </p>
              <p className="text-[10px] text-slate-500">
                Requested to join as {r.role}
                {r.createdAt ? ` · ${new Date(r.createdAt).toLocaleDateString()}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => review(r.id, 'reject')}
              disabled={busy !== null}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-500 hover:text-rose-600 disabled:opacity-50"
            >
              Reject
            </button>
            <button
              type="button"
              onClick={() => review(r.id, 'approve')}
              disabled={busy !== null}
              className="px-2.5 py-1.5 bg-[#2563EB] text-white rounded-lg text-[11px] font-bold disabled:opacity-50"
            >
              Approve
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

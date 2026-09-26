'use client';

import React, { useEffect, useState } from 'react';
import { X, Users } from 'lucide-react';

/**
 * Add to Team (§14): never adds directly — always sends an invitation
 * the invitee accepts or declines.
 */
export function AddToTeamModal({
  username,
  displayName,
  onClose,
  onSent,
}: {
  username: string;
  displayName: string;
  onClose: () => void;
  onSent?: () => void;
}) {
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamId, setTeamId] = useState('');
  const [role, setRole] = useState('member');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/teams/invitable');
        const json = await res.json();
        if (res.ok) {
          setTeams(json.data || []);
          if (json.data?.length > 0) setTeamId(json.data[0].id);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!teamId) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/teams/${teamId}/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, role, message: message.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to send invitation');
      setSent(true);
      onSent?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Add {displayName} to Team</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        {sent ? (
          <div className="text-center py-6 space-y-2">
            <span className="mx-auto w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center">
              <Users className="w-5 h-5 text-emerald-600" />
            </span>
            <p className="text-xs font-bold">Invitation sent</p>
            <p className="text-[11px] text-slate-400 max-w-[280px] mx-auto">
              {displayName} will be added to the team only after accepting the invitation.
            </p>
            <button type="button" onClick={onClose} className="mt-2 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-bold">Done</button>
          </div>
        ) : loading ? (
          <p className="text-xs text-slate-400 text-center py-6">Loading your teams…</p>
        ) : teams.length === 0 ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-xs font-bold">No teams you can invite to</p>
            <p className="text-[11px] text-slate-400 max-w-[300px] mx-auto">
              Create a team first (from your own profile → Teams → New team). Only team owners and admins can invite.
            </p>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-3">
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Select team</span>
              <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]">
                {teams.map((t: any) => (
                  <option key={t.id} value={t.id}>{t.name} · {t.workspaceName} ({t.myRole})</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]">
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600 space-y-1 block">
              <span>Message (optional)</span>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={300} placeholder="Would you like to join our team?" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#2563EB]" />
            </label>
            {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
            <button type="submit" disabled={sending || !teamId} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition">
              {sending ? 'Sending…' : 'Send Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { KlyroAvatar } from './KlyroAvatar';

/**
 * Incoming team invitations (§16): Accept creates the membership,
 * Decline closes it without adding anything (§18).
 */
export function TeamInvitationsCard({ onChanged }: { onChanged?: () => void }) {
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/team-invitations');
      const json = await res.json();
      if (res.ok) setInvites(json.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id: string, action: 'accept' | 'decline') {
    setInvites((prev) => prev.filter((i) => i.id !== id));
    try {
      const res = await fetch(`/api/v1/users/me/team-invitations/${id}/${action}`, { method: 'POST' });
      if (!res.ok) throw new Error('failed');
      onChanged?.();
    } catch {
      load();
    }
  }

  if (loading) return <p className="text-[11px] text-slate-400">Checking team invitations…</p>;
  if (invites.length === 0) return null;

  return (
    <div className="bg-white border border-primary-border rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-1 flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5 text-primary" /> Team Invitations
      </h3>
      <p className="text-[11px] text-slate-400 mb-3">Accept to join — nothing is added until you do.</p>
      <ul className="space-y-3">
        {invites.map((i: any) => (
          <li key={i.id} className="border border-slate-100 rounded-xl p-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style={{ backgroundColor: i.team?.color || '#2563EB' }}>
                {(i.team?.name || 'T').slice(0, 1).toUpperCase()}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold truncate">{i.team?.name}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {i.invitedByUser?.name} invited you as {i.role}{i.team?.workspaceName ? ` · ${i.team.workspaceName}` : ''}
                </div>
              </div>
            </div>
            {i.message && <p className="text-[11px] text-slate-500 italic mt-1.5">“{i.message}”</p>}
            <div className="flex items-center gap-2 mt-2">
              <KlyroAvatar user={i.invitedByUser} size="xs" />
              <span className="flex-1" />
              <button type="button" onClick={() => act(i.id, 'accept')} className="px-3 py-1.5 bg-primary text-white rounded-lg text-[11px] font-bold">Accept</button>
              <button type="button" onClick={() => act(i.id, 'decline')} className="px-3 py-1.5 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-500">Decline</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

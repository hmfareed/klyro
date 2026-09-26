'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { KlyroAvatar } from './KlyroAvatar';

export function FollowRequestsCard({ onAccepted }: { onAccepted?: () => void }) {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/users/me/follow-requests');
      const json = await res.json();
      if (res.ok) setRequests(json.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id: string, action: 'accept' | 'decline') {
    setRequests((prev) => prev.filter((r) => r.id !== id));
    try {
      await fetch(`/api/v1/users/me/follow-requests/${id}/${action}`, { method: 'POST' });
      if (action === 'accept') onAccepted?.();
    } catch {
      load();
    }
  }

  if (loading) return <p className="text-[11px] text-slate-400">Checking requests…</p>;
  if (requests.length === 0) return null;

  return (
    <div className="bg-white border border-amber-200 rounded-2xl p-5">
      <h3 className="text-xs font-bold mb-1">Follow Requests</h3>
      <p className="text-[11px] text-slate-400 mb-3">Your profile is private — approve who follows you.</p>
      <ul className="space-y-2">
        {requests.map((r: any) => (
          <li key={r.id} className="flex items-center gap-2.5">
            <KlyroAvatar user={r.user} size="sm" />
            <Link href={`/u/${r.user?.username}`} className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{r.user?.name}</div>
              <div className="text-[11px] text-slate-400 truncate">@{r.user?.username}</div>
            </Link>
            <button type="button" onClick={() => act(r.id, 'accept')} className="px-2.5 py-1 bg-[#2563EB] text-white rounded-lg text-[11px] font-bold">Accept</button>
            <button type="button" onClick={() => act(r.id, 'decline')} className="px-2.5 py-1 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-500">Decline</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

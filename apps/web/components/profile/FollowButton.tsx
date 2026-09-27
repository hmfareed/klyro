'use client';

import React, { useState } from 'react';
import { BellRing, Check } from 'lucide-react';

export function FollowButton({
  username,
  initial,
  onChange,
  size = 'md',
}: {
  username: string;
  initial: { isFollowing: boolean; status: string | null };
  onChange?: (rel: { isFollowing: boolean; status: string | null }, delta: { followers: number; following: number }) => void;
  size?: 'md' | 'sm';
}) {
  const [rel, setRel] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleClick() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (!rel.isFollowing && !rel.status) {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/follow`, { method: 'POST' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Follow failed');
        const next = json.data?.status === 'pending'
          ? { isFollowing: false, status: 'pending' as const }
          : { isFollowing: true, status: 'active' as const };
        setRel(next);
        onChange?.(next, json.data?.status === 'pending' ? { followers: 0, following: 0 } : { followers: 1, following: 0 });
      } else {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/follow`, { method: 'DELETE' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Unfollow failed');
        const next = { isFollowing: false, status: null };
        setRel(next);
        onChange?.(next, json.data?.wasActive ? { followers: -1, following: 0 } : { followers: 0, following: 0 });
      }
    } catch (err: any) {
      setError(err.message || 'Action failed');
      setTimeout(() => setError(''), 3500);
    } finally {
      setBusy(false);
    }
  }

  const cls = size === 'sm'
    ? 'px-2.5 py-1 text-[11px]'
    : 'px-3.5 py-2 text-xs';

  function wrap(button: React.ReactNode) {
    if (!error) return button;
    return (
      <span className="inline-flex flex-col items-start gap-1">
        {button}
        <span className="text-[11px] text-rose-600">{error}</span>
      </span>
    );
  }

  if (rel.status === 'pending') {
    return wrap(
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        title="Follow request pending — click to cancel"
        className={`inline-flex items-center gap-1.5 border border-amber-200 bg-amber-50 text-amber-700 rounded-xl font-semibold transition disabled:opacity-60 ${cls}`}
      >
        <BellRing className="w-3.5 h-3.5" /> Requested
      </button>
    );
  }
  if (rel.isFollowing) {
    return wrap(
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        title="Click to unfollow"
        className={`inline-flex items-center gap-1.5 border border-emerald-200 bg-emerald-50 text-emerald-700 rounded-xl font-semibold transition disabled:opacity-60 ${cls}`}
      >
        <Check className="w-3.5 h-3.5" /> Following
      </button>
    );
  }
  return wrap(
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-xl font-semibold hover:border-[#2563EB]/50 hover:text-[#2563EB] transition disabled:opacity-60 ${cls}`}
    >
      <BellRing className="w-3.5 h-3.5" /> {busy ? '…' : 'Follow'}
    </button>
  );
}

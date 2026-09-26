'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { KlyroAvatar } from './KlyroAvatar';
import { FollowButton } from './FollowButton';

export function FollowListModal({
  username,
  displayName,
  tab,
  viewerUsername,
  onClose,
}: {
  username: string;
  displayName: string;
  tab: 'followers' | 'following';
  viewerUsername?: string;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState(tab);
  const [items, setItems] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  async function load(tabName: string, cur?: string, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '20' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/${tabName}?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setItems((prev) => (append ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    setItems([]);
    setCursor(null);
    load(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, username]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4">
          <h3 className="text-sm font-bold">{displayName}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <div className="px-5 flex gap-4 text-xs font-semibold border-b border-slate-100 mt-1">
          {(['followers', 'following'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`py-2.5 border-b-2 capitalize transition ${activeTab === t ? 'border-[#2563EB] text-[#2563EB]' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {loading ? (
            <p className="text-xs text-slate-400 text-center py-8">Loading…</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              {activeTab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
            </p>
          ) : (
            items.map((row: any) => (
              <div key={row.id} className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-50">
                <KlyroAvatar user={row.user} size="sm" />
                <Link href={`/u/${row.user?.username}`} className="flex-1 min-w-0" onClick={onClose}>
                  <div className="text-xs font-semibold truncate">{row.user?.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">@{row.user?.username}</div>
                </Link>
                {row.user?.username && row.user.username !== viewerUsername && (
                  <FollowButton
                    username={row.user.username}
                    size="sm"
                    initial={{ isFollowing: Boolean(row.viewerIsFollowing), status: row.viewerIsFollowing ? 'active' : null }}
                    onChange={(next) => setItems((prev) => prev.map((r) => (r.id === row.id ? { ...r, viewerIsFollowing: next.isFollowing } : r)))}
                  />
                )}
              </div>
            ))
          )}
          {cursor && !loading && (
            <button
              type="button"
              onClick={() => load(activeTab, cursor, true)}
              disabled={loadingMore}
              className="w-full py-2 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 rounded-xl transition disabled:opacity-60"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

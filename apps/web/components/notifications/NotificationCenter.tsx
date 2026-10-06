'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell, X, CheckCheck, Users, UserPlus, MessageSquare, Inbox,
  Trophy, AtSign, FolderKanban, CheckSquare, Map as MapIcon,
  Building2, Check, Loader2,
} from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

function iconFor(type: string) {
  if (type.startsWith('ORGANIZATION_') || type.startsWith('ORG_')) return Building2;
  if (type.startsWith('TEAM_')) return Users;
  if (type.startsWith('FOLLOW_') || type === 'NEW_FOLLOWER') return UserPlus;
  if (type.startsWith('MESSAGE_') || type === 'NEW_MESSAGE') return MessageSquare;
  if (type === 'ACHIEVEMENT_UNLOCKED') return Trophy;
  if (type === 'PROFILE_MENTIONED') return AtSign;
  if (type === 'TASK_COMPLETED') return CheckSquare;
  if (type.startsWith('ROADMAP_')) return MapIcon;
  if (type === 'COMMENT_CREATED') return MessageSquare;
  if (type === 'PROJECT_CREATED') return FolderKanban;
  return Inbox;
}

function groupLabel(d?: string | Date | null) {
  if (!d) return 'Older';
  const dt = new Date(d);
  const now = new Date();
  const day = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (day(dt) === day(now)) return 'Today';
  const y = new Date(now.getTime() - 86400000);
  if (day(dt) === day(y)) return 'Yesterday';
  return 'Older';
}

function timeAgo(d?: string | Date | null) {
  if (!d) return '';
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** Notification center (§64): in-app stream for profile interactions. */
export function NotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const loadUnread = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/notifications/unread-count');
      const json = await res.json();
      if (res.ok) setUnread(json.data?.unread ?? 0);
    } catch {
      // polling is best-effort
    }
  }, []);

  async function load(cur?: string, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '15' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/notifications?${qs.toString()}`);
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
    loadUnread();
    const t = setInterval(loadUnread, 30000);
    return () => clearInterval(t);
  }, [loadUnread]);

  useEffect(() => {
    if (open) {
      load();
      fetch('/api/v1/notifications/seen', { method: 'POST' }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open ]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const [loadingAction, setLoadingAction] = useState<{ id: string; action: 'accept' | 'decline' } | null>(null);
  const [actionStates, setActionStates] = useState<Record<string, 'accepted' | 'declined'>>({});

  async function openItem(n: any) {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      fetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
    }
    setOpen(false);
    if (n.status === 'declined' || actionStates[n.id] === 'declined') {
      return;
    }
    if (n.url) router.push(n.url);
  }

  async function handleAcceptOrgInvite(e: React.MouseEvent, n: any) {
    e.stopPropagation();
    const token = n.url?.split('/invite/')[1];
    if (!token) {
      openItem(n);
      return;
    }
    setLoadingAction({ id: n.id, action: 'accept' });
    try {
      const res = await fetch(`/api/v1/organizations/invitations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to accept invitation');
      }
      setActionStates((prev) => ({ ...prev, [n.id]: 'accepted' }));
      if (json.data?.organizationId) {
        localStorage.setItem('klyro:selectedOrgId', json.data.organizationId);
      }
      fetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) =>
        prev.map((x) =>
          x.id === n.id
            ? { ...x, read: true, status: 'accepted', body: 'You joined the organization.' }
            : x
        )
      );
      setUnread((u) => Math.max(0, u - 1));
      setTimeout(() => {
        setOpen(false);
        window.location.href = '/workspace';
      }, 700);
    } catch {
      openItem(n);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDeclineOrgInvite(e: React.MouseEvent, n: any) {
    e.stopPropagation();
    const token = n.url?.split('/invite/')[1];
    if (!token) {
      openItem(n);
      return;
    }
    setLoadingAction({ id: n.id, action: 'decline' });
    try {
      const res = await fetch(`/api/v1/organizations/invitations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'decline' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to decline invitation');
      }
      setActionStates((prev) => ({ ...prev, [n.id]: 'declined' }));
      fetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) =>
        prev.map((x) =>
          x.id === n.id
            ? { ...x, read: true, status: 'declined', body: 'You declined the invitation.' }
            : x
        )
      );
      setUnread((u) => Math.max(0, u - 1));
    } catch (err: any) {
      console.error('Failed to decline invitation:', err);
    } finally {
      setLoadingAction(null);
    }
  }

  // Space invitations (direct space shares): accept flips pending membership
  // to active (quota-checked server-side); decline removes it.
  const spaceProjectId = (n: any): string | null => {
    if (n.projectId) return String(n.projectId);
    const m = /[0-9a-f]{24}/i.exec(n.url || '');
    return m ? m[0] : null;
  };

  async function handleAcceptSpaceInvite(e: React.MouseEvent, n: any) {
    e.stopPropagation();
    const pid = spaceProjectId(n);
    if (!pid) {
      openItem(n);
      return;
    }
    setLoadingAction({ id: n.id, action: 'accept' });
    try {
      const res = await fetch(`/api/v1/projects/${pid}/members/accept`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to accept invitation');
      setActionStates((prev) => ({ ...prev, [n.id]: 'accepted' }));
      fetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) =>
        prev.map((x) =>
          x.id === n.id ? { ...x, read: true, status: 'accepted', body: 'You joined the space.' } : x
        )
      );
      setUnread((u) => Math.max(0, u - 1));
      setTimeout(() => {
        setOpen(false);
        window.location.href = '/workspace';
      }, 700);
    } catch {
      openItem(n);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDeclineSpaceInvite(e: React.MouseEvent, n: any) {
    e.stopPropagation();
    const pid = spaceProjectId(n);
    if (!pid) {
      openItem(n);
      return;
    }
    setLoadingAction({ id: n.id, action: 'decline' });
    try {
      const res = await fetch(`/api/v1/projects/${pid}/members/decline`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to decline invitation');
      setActionStates((prev) => ({ ...prev, [n.id]: 'declined' }));
      fetch(`/api/v1/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) =>
        prev.map((x) =>
          x.id === n.id ? { ...x, read: true, status: 'declined', body: 'You declined the invitation.' } : x
        )
      );
      setUnread((u) => Math.max(0, u - 1));
    } catch (err: any) {
      console.error('Failed to decline invitation:', err);
    } finally {
      setLoadingAction(null);
    }
  }

  async function readAll() {    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnread(0);
    try {
      await fetch('/api/v1/notifications/read-all', { method: 'POST' });
    } catch {
      loadUnread();
    }
  }

  const groups: { label: string; items: any[] }[] = [];
  for (const n of items) {
    const label = groupLabel(n.createdAt);
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(n);
    else groups.push({ label, items: [n] });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] bg-white border border-line-soft rounded-2xl shadow-xl z-50 flex flex-col overflow-hidden max-h-[70vh]">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 flex-shrink-0">
            <span className="text-xs font-bold">Notifications</span>
            <span className="flex items-center gap-1">
              {unread > 0 && (
                <button type="button" onClick={readAll} title="Mark all read" className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-blue-50 transition">
                  <CheckCheck className="w-4 h-4" />
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <p className="text-[11px] text-slate-400 text-center py-10">Loading notifications…</p>
            ) : items.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center py-10 px-6">Nothing here yet — follows, messages, team invites and achievements will show up.</p>
            ) : (
              groups.map((g) => (
                <div key={g.label}>
                  <p className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{g.label}</p>
                  {g.items.map((n: any) => {
                    const Icon = iconFor(n.type);
                    return (
                      <button key={n.id} type="button" onClick={() => openItem(n)} className={`w-full flex items-start gap-3 px-4 py-2.5 text-left transition ${n.read ? '' : 'bg-blue-50/50'} hover:bg-slate-50`}>
                        {n.actor ? (
                          <KlyroAvatar user={n.actor} size="sm" />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0">
                            <Icon className="w-4 h-4 text-primary" />
                          </span>
                        )}
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs leading-snug">
                            <span className={n.read ? 'font-medium' : 'font-bold'}>{n.title}</span>
                          </span>
                          {n.body && <span className="block text-[11px] text-slate-400 truncate mt-0.5">{n.body}</span>}
                          {n.type === 'ORGANIZATION_INVITATION' && (
                            <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                              {actionStates[n.id] === 'accepted' || n.status === 'accepted' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm">
                                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Accepted</span>
                                </span>
                              ) : actionStates[n.id] === 'declined' || n.status === 'declined' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 shadow-sm">
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Declined</span>
                                </span>
                              ) : n.url?.includes('/invite/') ? (
                                <div className="flex items-center gap-2">
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => handleAcceptOrgInvite(e, n)}
                                    className={`px-2.5 py-1 bg-primary hover:bg-primary-hover text-white rounded-lg text-[11px] font-bold transition inline-flex items-center gap-1 shadow-sm cursor-pointer ${
                                      loadingAction?.id === n.id ? 'pointer-events-none opacity-80' : ''
                                    }`}
                                  >
                                    {loadingAction?.id === n.id && loadingAction?.action === 'accept' ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Check className="w-3 h-3" />
                                    )}
                                    <span>Accept & Join</span>
                                  </span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => handleDeclineOrgInvite(e, n)}
                                    className={`px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-sm cursor-pointer ${
                                      loadingAction?.id === n.id ? 'pointer-events-none opacity-80' : ''
                                    }`}
                                  >
                                    {loadingAction?.id === n.id && loadingAction?.action === 'decline' ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <X className="w-3 h-3 text-slate-400" />
                                    )}
                                    <span>Decline</span>
                                  </span>
                                </div>
                              ) : null}
                            </div>
                          )}
                          {n.type === 'SPACE_INVITATION' && (
                            <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                              {actionStates[n.id] === 'accepted' || n.status === 'accepted' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm">
                                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Accepted</span>
                                </span>
                              ) : actionStates[n.id] === 'declined' || n.status === 'declined' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 shadow-sm">
                                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Declined</span>
                                </span>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => handleAcceptSpaceInvite(e, n)}
                                    className={`px-2.5 py-1 bg-primary hover:bg-primary-hover text-white rounded-lg text-[11px] font-bold transition inline-flex items-center gap-1 shadow-sm cursor-pointer ${
                                      loadingAction?.id === n.id ? 'pointer-events-none opacity-80' : ''
                                    }`}
                                  >
                                    {loadingAction?.id === n.id && loadingAction?.action === 'accept' ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Check className="w-3 h-3" />
                                    )}
                                    <span>Accept & Join</span>
                                  </span>
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => handleDeclineSpaceInvite(e, n)}
                                    className={`px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold transition inline-flex items-center gap-1 shadow-sm cursor-pointer ${
                                      loadingAction?.id === n.id ? 'pointer-events-none opacity-80' : ''
                                    }`}
                                  >
                                    {loadingAction?.id === n.id && loadingAction?.action === 'decline' ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <X className="w-3 h-3 text-slate-400" />
                                    )}
                                    <span>Decline</span>
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                          <span className="block text-[10px] text-slate-400 mt-1">{timeAgo(n.createdAt)}</span>
                        </span>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
            {cursor && !loading && (
              <button type="button" onClick={() => load(cursor, true)} disabled={loadingMore} className="w-full py-2.5 text-[11px] font-bold text-primary hover:bg-blue-50 transition disabled:opacity-60">
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

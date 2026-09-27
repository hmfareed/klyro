'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Share2, Link2, Ban, Flag, Check, Send, X } from 'lucide-react';
import type { ReportReason } from '@klyro/types';

const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'spam', label: 'Spam' },
  { id: 'harassment', label: 'Harassment' },
  { id: 'impersonation', label: 'Impersonation' },
  { id: 'inappropriate', label: 'Inappropriate content' },
  { id: 'other', label: 'Other' },
];

function ReportModal({
  username,
  displayName,
  onClose,
}: {
  username: string;
  displayName: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, details: details.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Submit failed');
      setSent(true);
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
          <h3 className="text-sm font-bold">Report {displayName}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        {sent ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-xs font-bold">Report submitted</p>
            <p className="text-[11px] text-slate-400 max-w-[300px] mx-auto">Thanks — our team will review this profile.</p>
            <button type="button" onClick={onClose} className="mt-2 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-bold">Done</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReason(r.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition ${reason === r.id ? 'bg-blue-50/60 text-[#2563EB]' : 'hover:bg-slate-50'}`}
                >
                  <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${reason === r.id ? 'border-[#2563EB]' : 'border-slate-200'}`}>
                    {reason === r.id && <span className="w-2 h-2 rounded-full bg-[#2563EB]" />}
                  </span>
                  {r.label}
                </button>
              ))}
            </div>
            <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={2000} placeholder="Details (optional)" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#2563EB]" />
            {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
            <button type="submit" disabled={sending} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition">
              {sending ? 'Submitting…' : 'Submit Report'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function ShareProfileModal({
  username,
  displayName,
  onClose,
}: {
  username: string;
  displayName: string;
  onClose: () => void;
}) {
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/v1/conversations');
        const json = await res.json();
        if (res.ok) setConversations(json.data || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function share(conversationId: string) {
    setSendingId(conversationId);
    try {
      const url = `${window.location.origin}/u/${username}`;
      const res = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: `Check out ${displayName}'s profile: ${url}` }),
      });
      if (res.ok) setSentId(conversationId);
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Share to Klyro</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        {loading ? (
          <p className="text-[11px] text-slate-400 text-center py-6">Loading conversations…</p>
        ) : conversations.length === 0 ? (
          <p className="text-[11px] text-slate-400 text-center py-6">No conversations yet — message someone from their profile first, then share here.</p>
        ) : (
          <ul className="space-y-1 max-h-[50vh] overflow-y-auto">
            {conversations.map((c: any) => (
              <li key={c.id} className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-slate-50">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">{c.otherUser?.name || 'User'}</div>
                  <div className="text-[11px] text-slate-400 truncate">@{c.otherUser?.username}</div>
                </div>
                <button
                  type="button"
                  onClick={() => share(c.id)}
                  disabled={sendingId === c.id || sentId === c.id}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-lg text-[11px] font-bold"
                >
                  {sentId === c.id ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                  {sentId === c.id ? 'Sent' : sendingId === c.id ? '…' : 'Send'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ProfileMenu({
  username,
  displayName,
  onChanged,
}: {
  username: string;
  displayName: string;
  onChanged?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/block-status`);
        const json = await res.json();
        if (res.ok) setBlockedByMe(Boolean(json.data?.blockedByMe));
      } catch {
        // menu still works without it
      }
    }
    load();
  }, [username]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirmBlock(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function profileUrl() {
    return `${window.location.origin}/u/${username}`;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — still close the menu
    }
    setOpen(false);
  }

  async function share() {
    const url = profileUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: `${displayName} on Klyro`, url });
        setOpen(false);
        return;
      }
    } catch {
      // user dismissed — fall through
    }
    copyLink();
  }

  async function toggleBlock() {
    if (!confirmBlock) {
      setConfirmBlock(true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/block`, {
        method: blockedByMe ? 'DELETE' : 'POST',
      });
      if (res.ok) {
        setBlockedByMe(!blockedByMe);
        setOpen(false);
        setConfirmBlock(false);
        onChanged?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="p-2 border border-slate-200 rounded-xl text-slate-400 hover:text-slate-600 transition"
        aria-label="Profile options"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl p-1.5 z-40 text-xs font-medium">
          <button type="button" onClick={share} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left">
            <Share2 className="w-3.5 h-3.5 text-slate-400" /> Share Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowShare(true);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left"
          >
            <Send className="w-3.5 h-3.5 text-slate-400" /> Share to Klyro
          </button>
          <button type="button" onClick={copyLink} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5 text-slate-400" />}
            {copied ? 'Copied!' : 'Copy Profile Link'}
          </button>
          <div className="border-t border-slate-100 my-1" />
          <button
            type="button"
            onClick={toggleBlock}
            disabled={busy}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left transition ${confirmBlock ? 'bg-rose-50 text-rose-600 font-bold' : 'hover:bg-slate-50'}`}
          >
            <Ban className="w-3.5 h-3.5 text-slate-400" />
            {blockedByMe ? 'Unblock User' : confirmBlock ? 'Click again to confirm' : 'Block User'}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowReport(true);
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-left"
          >
            <Flag className="w-3.5 h-3.5 text-slate-400" /> Report User
          </button>
        </div>
      )}
      {showReport && (
        <ReportModal username={username} displayName={displayName} onClose={() => setShowReport(false)} />
      )}
      {showShare && (
        <ShareProfileModal username={username} displayName={displayName} onClose={() => setShowShare(false)} />
      )}
    </div>
  );
}

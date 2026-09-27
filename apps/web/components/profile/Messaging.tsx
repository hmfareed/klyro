'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Mail, X } from 'lucide-react';

const PERMISSION_OPTIONS = [
  { id: 'everyone', label: 'Everyone', hint: 'Anyone signed in can message you directly.' },
  { id: 'workspace', label: 'Workspace members', hint: 'People in your workspaces message directly; others send a request.' },
  { id: 'team', label: 'Team members', hint: 'People in your teams message directly; others send a request.' },
  { id: 'following', label: 'People I follow', hint: 'People you follow message directly; others send a request.' },
  { id: 'nobody', label: 'Nobody', hint: 'No new conversations or requests.' },
] as const;

/** Who-can-message-me selector (§40). Self only. */
export function MessagePermissionCard({
  initial,
  onChanged,
}: {
  initial?: string;
  onChanged?: (v: string) => void;
}) {
  const [value, setValue] = useState(initial || 'workspace');
  const [saving, setSaving] = useState(false);

  async function select(v: string) {
    if (v === value) return;
    const prev = value;
    setValue(v);
    setSaving(true);
    try {
      const res = await fetch('/api/v1/users/me/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messagePermission: v }),
      });
      if (!res.ok) throw new Error('Save failed');
      onChanged?.(v);
    } catch {
      setValue(prev);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h4 className="text-xs font-bold">Who can message me?</h4>
      <p className="text-[11px] text-slate-400 mt-0.5 mb-2">Direct chats open in Klyro Chat; everyone else sends a request first.</p>
      <div className="space-y-1">
        {PERMISSION_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => select(o.id)}
            disabled={saving}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${value === o.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}
          >
            <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${value === o.id ? 'border-[#2563EB]' : 'border-slate-200'}`}>
              {value === o.id && <span className="w-2 h-2 rounded-full bg-[#2563EB]" />}
            </span>
            <span>
              <span className="block text-xs font-semibold">{o.label}</span>
              <span className="block text-[11px] text-slate-400">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Profile Message entry (§§36-38): direct chat, request, or disabled. */
export function MessageButton({
  username,
  displayName,
  variant = 'primary',
  refreshKey = 0,
}: {
  username: string;
  displayName: string;
  variant?: 'primary' | 'secondary';
  refreshKey?: number;
}) {
  const router = useRouter();
  const [gate, setGate] = useState<{ channel: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRequest, setShowRequest] = useState(false);

  useEffect(() => {
    async function load() {
      setGate(null);
      try {
        const res = await fetch(`/api/v1/users/${encodeURIComponent(username)}/message-permission`);
        const json = await res.json();
        if (res.ok) setGate(json.data);
      } catch {
        // leave null → disabled fallback
      }
    }
    load();
  }, [username, refreshKey]);

  async function openDirect() {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/conversations/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      const json = await res.json();
      if (json.data?.conversation) {
        router.push(`/messages?conversation=${json.data.conversation.id}`);
      } else if (json.data?.requestRequired) {
        setShowRequest(true);
      }
    } finally {
      setBusy(false);
    }
  }

  const cls =
    variant === 'primary'
      ? 'px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl'
      : 'w-full py-2.5 border border-slate-200 hover:border-[#2563EB]/50 hover:text-[#2563EB] rounded-xl text-slate-700';

  if (!gate) {
    return (
      <button type="button" disabled className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold opacity-60 cursor-wait ${cls}`}>
        {variant === 'primary' ? <MessageSquare className="w-3.5 h-3.5" /> : <Mail className="w-4 h-4" />}
        Message
      </button>
    );
  }
  if (gate.channel === 'none') {
    const blocked = gate.reason === 'blocked';
    return (
      <button type="button" disabled title={blocked ? 'Messaging is unavailable between you' : `${displayName} is not accepting messages`} className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400 cursor-not-allowed ${variant === 'primary' ? 'px-3.5 py-2 bg-slate-100 rounded-xl' : `${cls} opacity-60`}`}>
        {variant === 'primary' ? <MessageSquare className="w-3.5 h-3.5" /> : <Mail className="w-4 h-4" />}
        {blocked ? 'Unavailable' : 'Message'}
      </button>
    );
  }
  if (gate.channel === 'request') {
    return (
      <>
        <button type="button" onClick={() => setShowRequest(true)} title="Send a message request" className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition ${variant === 'primary' ? 'px-3.5 py-2 border border-slate-200 rounded-xl hover:border-[#2563EB]/50 hover:text-[#2563EB]' : `${cls}`}`}>
          {variant === 'primary' ? <MessageSquare className="w-3.5 h-3.5" /> : <Mail className="w-4 h-4" />}
          Message
        </button>
        {showRequest && (
          <MessageRequestModal username={username} displayName={displayName} onClose={() => setShowRequest(false)} />
        )}
      </>
    );
  }
  return (
    <button type="button" onClick={openDirect} disabled={busy} className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition disabled:opacity-60 ${cls}`}>
      {variant === 'primary' ? <MessageSquare className="w-3.5 h-3.5" /> : <Mail className="w-4 h-4" />}
      {busy ? 'Opening…' : 'Message'}
    </button>
  );
}

/** Request-a-chat dialog (§38). */
export function MessageRequestModal({
  username,
  displayName,
  onClose,
}: {
  username: string;
  displayName: string;
  onClose: () => void;
}) {
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/v1/message-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, body: body.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Send failed');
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
          <h3 className="text-sm font-bold">Message {displayName}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        {sent ? (
          <div className="text-center py-6 space-y-2">
            <p className="text-xs font-bold">Request sent</p>
            <p className="text-[11px] text-slate-400 max-w-[280px] mx-auto">
              {displayName} will see your message once they accept the request.
            </p>
            <button type="button" onClick={onClose} className="mt-2 px-4 py-2 bg-[#2563EB] text-white rounded-xl text-xs font-bold">Done</button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-3">
            <p className="text-[11px] text-slate-500">
              {displayName} accepts chats from a limited circle — write an opener and they can accept or decline.
            </p>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={2000} placeholder={`Hi ${displayName}, I'd like to discuss…`} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#2563EB]" />
            {error && <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>}
            <button type="submit" disabled={sending || !body.trim()} className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition">
              {sending ? 'Sending…' : 'Send Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

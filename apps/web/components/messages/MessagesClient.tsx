'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Send, Inbox } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Logo } from '@/components/Logo';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

function timeHM(d?: string | Date | null) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function MessagesClient() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/conversations');
      const json = await res.json();
      if (res.ok) setConversations(json.data || []);
    } catch {
      // polling is best-effort
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/message-requests');
      const json = await res.json();
      if (res.ok) {
        setRequests(json.data || []);
        if ((json.data || []).length > 0) setShowRequests((prev) => prev);
      }
    } catch {
      // polling is best-effort
    }
  }, []);

  const loadThread = useCallback(async (id: string, cur?: string, append = false) => {
    try {
      const qs = new URLSearchParams({ limit: '30' });
      if (cur) qs.set('cursor', cur);
      const res = await fetch(`/api/v1/conversations/${id}/messages?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) {
        if (append) {
          setMessages((prev) => [...(json.data || []), ...prev]);
        } else {
          setMessages(json.data || []);
        }
        setCursor(json.nextCursor || null);
        await fetch(`/api/v1/conversations/${id}/read`, { method: 'POST' });
        loadConversations();
      }
    } catch {
      // polling is best-effort
    }
  }, [loadConversations]);

  // Initial + deep link (?conversation=)
  useEffect(() => {
    loadConversations();
    loadRequests();
    const deep = searchParams.get('conversation');
    if (deep) {
      setActiveId(deep);
      loadThread(deep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Polling refresh (realtime upgrade path is the socket app).
  useEffect(() => {
    const t = setInterval(() => {
      loadConversations();
      loadRequests();
      if (activeId) loadThread(activeId);
    }, 5000);
    return () => clearInterval(t);
  }, [activeId, loadConversations, loadRequests, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeId]);

  function openConversation(id: string) {
    setActiveId(id);
    setMessages([]);
    setCursor(null);
    loadThread(id);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !activeId) return;
    setSending(true);
    try {
      const res = await fetch(`/api/v1/conversations/${activeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft.trim() }),
      });
      const json = await res.json();
      if (res.ok) {
        setMessages((prev) => [...prev, json.data]);
        setDraft('');
        loadConversations();
      }
    } finally {
      setSending(false);
    }
  }

  async function actOnRequest(id: string, action: 'accept' | 'decline') {
    setRequests((prev) => prev.filter((r) => r.id !== id));
    try {
      const res = await fetch(`/api/v1/message-requests/${id}/${action}`, { method: 'POST' });
      const json = await res.json();
      if (res.ok && action === 'accept' && json.data?.conversationId) {
        loadConversations();
        openConversation(json.data.conversationId);
        setShowRequests(false);
      }
    } catch {
      loadRequests();
    }
  }

  const active = conversations.find((c) => c.id === activeId) || null;

  return (
    <div className="flex h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased overflow-hidden">
      {/* Slim sidebar */}
      <aside className="w-60 flex-shrink-0 bg-[#0B1526] text-slate-300 hidden md:flex flex-col select-none">
        <div className="px-5 py-4">
          <Link href="/workspace" className="flex items-center gap-2">
            <Logo size="sm" theme="dark" showTagline={false} />
          </Link>
        </div>
        <nav className="p-3 space-y-1 text-[13px]">
          <Link href="/workspace" className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Home</Link>
          <Link href="/u/me" className="flex items-center gap-3 px-3.5 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">My Profile</Link>
          <span className="flex items-center gap-3 px-3.5 py-2 rounded-lg bg-white/10 text-white font-semibold">Chat</span>
        </nav>
        <div className="mt-auto p-4 border-t border-white/10">
          <div className="flex items-center gap-2">
            <KlyroAvatar user={{ name: user?.name, avatarUrl: user?.avatarUrl }} size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.name || 'User'}</div>
              <div className="text-[11px] text-slate-400 truncate">{user?.email || ''}</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Conversation list */}
      <div className={`${activeId ? 'hidden md:flex' : 'flex'} w-full md:w-80 flex-shrink-0 bg-white border-r border-[#EDF1F7] flex-col`}>
        <div className="px-4 py-4 border-b border-slate-100">
          <h1 className="text-sm font-bold">Chat</h1>
          <button type="button" onClick={() => setShowRequests(!showRequests)} className="mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 transition">
            <Inbox className="w-3.5 h-3.5 text-slate-400" />
            Message Requests
            {requests.length > 0 && <span className="ml-auto bg-[#2563EB] text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{requests.length}</span>}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {showRequests ? (
            <div className="p-3 space-y-2">
              {requests.length === 0 ? (
                <p className="text-[11px] text-slate-400 text-center py-6">No pending requests.</p>
              ) : (
                requests.map((r: any) => (
                  <div key={r.id} className="border border-slate-100 rounded-2xl p-3">
                    <div className="flex items-center gap-2">
                      <KlyroAvatar user={r.fromUser} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold truncate">{r.fromUser?.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">@{r.fromUser?.username}</div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">{r.body}</p>
                    <div className="flex gap-2 mt-2">
                      <button type="button" onClick={() => actOnRequest(r.id, 'accept')} className="flex-1 py-1.5 bg-[#2563EB] text-white rounded-lg text-[11px] font-bold">Accept</button>
                      <button type="button" onClick={() => actOnRequest(r.id, 'decline')} className="flex-1 py-1.5 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-500">Decline</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-[11px] text-slate-400 text-center py-10 px-6">No conversations yet. Visit someone&apos;s profile and hit Message to start chatting.</p>
          ) : (
            conversations.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openConversation(c.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition ${activeId === c.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'}`}
              >
                <KlyroAvatar user={c.otherUser} size="md" />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="text-xs font-bold truncate">{c.otherUser?.name || 'User'}</span>
                    {c.unread > 0 && <span className="bg-[#2563EB] text-white text-[10px] font-bold rounded-full px-1.5 py-px">{c.unread}</span>}
                  </span>
                  <span className="block text-[11px] text-slate-400 truncate">{c.lastMessage?.body || 'No messages yet'}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Thread */}
      <div className={`${activeId ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0`}>
        {!active ? (
          <div className="flex-1 hidden md:flex items-center justify-center">
            <p className="text-xs text-slate-400">Select a conversation to start messaging.</p>
          </div>
        ) : (
          <>
            <div className="h-16 bg-white border-b border-[#EDF1F7] px-4 flex items-center gap-3 flex-shrink-0">
              <button type="button" onClick={() => setActiveId(null)} className="md:hidden p-1.5 rounded-lg hover:bg-slate-100">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <KlyroAvatar user={active.otherUser} size="sm" />
              <Link href={`/u/${active.otherUser?.username}`} className="min-w-0">
                <div className="text-xs font-bold truncate hover:text-[#2563EB]">{active.otherUser?.name}</div>
                <div className="text-[11px] text-slate-400 truncate">@{active.otherUser?.username}</div>
              </Link>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
              {cursor && (
                <button type="button" onClick={() => loadThread(active.id, cursor, true)} className="mx-auto block text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 px-3 py-1.5 rounded-xl">
                  Load older
                </button>
              )}
              {messages.map((m: any) => {
                const mine = m.senderId === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${mine ? 'bg-[#2563EB] text-white rounded-br-md' : 'bg-white border border-slate-100 rounded-bl-md'}`}>
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className={`text-[10px] mt-1 text-right ${mine ? 'text-blue-100' : 'text-slate-400'}`}>{timeHM(m.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={send} className="bg-white border-t border-[#EDF1F7] px-4 py-3 flex items-center gap-2 flex-shrink-0">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" maxLength={5000} className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#2563EB]" />
              <button type="submit" disabled={sending || !draft.trim()} className="p-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-xl transition" aria-label="Send">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

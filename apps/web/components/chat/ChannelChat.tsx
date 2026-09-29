'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Hash,
  Lock,
  Plus,
  Send,
  Smile,
  Paperclip,
  MessageSquare,
  ChevronRight,
  X,
  Users,
  Info,
  MoreVertical,
  Check,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ChannelResponse, ChannelMessageResponse, ChannelType } from '@klyro/types';
import { useAuth } from '@/lib/auth-context';

interface ChannelChatProps {
  workspaceId: string;
  projectId?: string;
  initialChannelId?: string;
}

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '🎉', '🚀', '👀'];

export function ChannelChat({ workspaceId, projectId, initialChannelId }: ChannelChatProps) {
  const { user } = useAuth();
  const [channels, setChannels] = useState<ChannelResponse[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(initialChannelId || null);
  const [messages, setMessages] = useState<ChannelMessageResponse[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [activeThreadRoot, setActiveThreadRoot] = useState<ChannelMessageResponse | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChannelMessageResponse[]>([]);
  const [threadInputText, setThreadInputText] = useState('');
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelTopic, setNewChannelTopic] = useState('');
  const [newChannelPrivate, setNewChannelPrivate] = useState(false);
  const [newChannelType, setNewChannelType] = useState<ChannelType>('workspace');
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [filterQuery, setFilterQuery] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<any>(null);

  // Load Channels
  const fetchChannels = useCallback(async () => {
    try {
      const url = new URL('/api/v1/channels', window.location.origin);
      url.searchParams.set('workspaceId', workspaceId);
      if (projectId) url.searchParams.set('projectId', projectId);

      const res = await fetch(url.toString());
      if (res.ok) {
        const json = await res.json();
        setChannels(json.data || []);
        if (!activeChannelId && json.data?.length > 0) {
          setActiveChannelId(json.data[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch channels', err);
    }
  }, [workspaceId, projectId, activeChannelId]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  // Load Messages for Active Channel
  const fetchMessages = useCallback(async (channelId: string) => {
    setIsLoadingMessages(true);
    try {
      const res = await fetch(`/api/v1/channels/${channelId}/messages`);
      if (res.ok) {
        const json = await res.json();
        setMessages(json.data || []);
        // Mark channel as read
        fetch(`/api/v1/channels/${channelId}/read`, { method: 'POST' }).catch(() => {});
      }
    } catch (err) {
      console.error('Failed to fetch messages', err);
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (activeChannelId) {
      fetchMessages(activeChannelId);
      setActiveThreadRoot(null);
    }
  }, [activeChannelId, fetchMessages]);

  // Load Thread Messages
  const fetchThreadMessages = useCallback(async (channelId: string, rootId: string) => {
    try {
      const res = await fetch(`/api/v1/channels/${channelId}/messages?threadRootId=${rootId}`);
      if (res.ok) {
        const json = await res.json();
        setThreadMessages(json.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch thread messages', err);
    }
  }, []);

  useEffect(() => {
    if (activeChannelId && activeThreadRoot) {
      fetchThreadMessages(activeChannelId, activeThreadRoot.id);
    }
  }, [activeChannelId, activeThreadRoot, fetchThreadMessages]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Socket Connection for Real-Time
  useEffect(() => {
    let socket: any = null;
    try {
      const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4000';
      // Lazy load socket.io-client
      import('socket.io-client').then(({ io }) => {
        socket = io(realtimeUrl, {
          withCredentials: true,
          transports: ['websocket', 'polling'],
        });
        socketRef.current = socket;

        socket.on('connect', () => {
          if (activeChannelId) {
            socket.emit('room:join', { type: 'channel', id: activeChannelId });
          }
        });

        socket.on('message:new', (newMsg: ChannelMessageResponse) => {
          if (newMsg.channelId === activeChannelId) {
            if (newMsg.threadRootId) {
              // Update thread list if this thread is open
              if (activeThreadRoot && activeThreadRoot.id === newMsg.threadRootId) {
                setThreadMessages((prev) => [...prev, newMsg]);
              }
              // Update root message reply count
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === newMsg.threadRootId ? { ...m, replyCount: (m.replyCount || 0) + 1 } : m
                )
              );
            } else {
              setMessages((prev) => [...prev, newMsg]);
            }
          }
        });

        socket.on('message:updated', (updated: ChannelMessageResponse) => {
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          if (activeThreadRoot?.id === updated.id) {
            setActiveThreadRoot(updated);
          }
          setThreadMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        });

        socket.on('message:deleted', ({ messageId }: { messageId: string }) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId ? { ...m, body: 'This message was deleted.', deletedAt: new Date().toISOString() } : m
            )
          );
        });

        socket.on('reaction:updated', ({ messageId, reactions }: any) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
          );
          setThreadMessages((prev) =>
            prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
          );
        });

        socket.on('channel:typing', ({ channelId, userId }: any) => {
          if (channelId === activeChannelId && userId !== user?.id) {
            setTypingUsers((prev) => new Set(prev).add(userId));
            setTimeout(() => {
              setTypingUsers((prev) => {
                const next = new Set(prev);
                next.delete(userId);
                return next;
              });
            }, 3000);
          }
        });
      });
    } catch (err) {
      console.error('Socket init failed', err);
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [activeChannelId, activeThreadRoot, user?.id]);

  // Join channel room on active channel change
  useEffect(() => {
    if (socketRef.current && activeChannelId) {
      socketRef.current.emit('room:join', { type: 'channel', id: activeChannelId });
    }
  }, [activeChannelId]);

  // Send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !activeChannelId) return;

    const body = inputText.trim();
    setInputText('');

    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      if (res.ok) {
        const json = await res.json();
        // Optimistically add if not already received from socket
        setMessages((prev) => (prev.some((m) => m.id === json.data.id) ? prev : [...prev, json.data]));
      }
    } catch (err) {
      console.error('Failed to send message', err);
    }
  };

  // Send thread reply
  const handleSendThreadReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!threadInputText.trim() || !activeChannelId || !activeThreadRoot) return;

    const body = threadInputText.trim();
    setThreadInputText('');

    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, threadRootId: activeThreadRoot.id }),
      });
      if (res.ok) {
        const json = await res.json();
        setThreadMessages((prev) => (prev.some((m) => m.id === json.data.id) ? prev : [...prev, json.data]));
        setMessages((prev) =>
          prev.map((m) => (m.id === activeThreadRoot.id ? { ...m, replyCount: (m.replyCount || 0) + 1 } : m))
        );
      }
    } catch (err) {
      console.error('Failed to send thread reply', err);
    }
  };

  // Toggle reaction
  const handleToggleReaction = async (messageId: string, emoji: string) => {
    if (!activeChannelId) return;
    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });
      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => prev.map((m) => (m.id === messageId ? json.data : m)));
        setThreadMessages((prev) => prev.map((m) => (m.id === messageId ? json.data : m)));
      }
    } catch (err) {
      console.error('Failed to toggle reaction', err);
    }
  };

  // Create Channel
  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;

    try {
      const res = await fetch('/api/v1/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          projectId: newChannelType === 'project' ? projectId : undefined,
          name: newChannelName.trim(),
          topic: newChannelTopic.trim(),
          type: newChannelType,
          isPrivate: newChannelPrivate,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setChannels((prev) => [...prev, json.data]);
        setActiveChannelId(json.data.id);
        setIsCreatingChannel(false);
        setNewChannelName('');
        setNewChannelTopic('');
        setNewChannelPrivate(false);
      }
    } catch (err) {
      console.error('Failed to create channel', err);
    }
  };

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  const filteredChannels = channels.filter((c) =>
    c.name.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="flex h-full w-full bg-white dark:bg-slate-950 overflow-hidden font-sans border-t border-slate-200 dark:border-slate-800">
      {/* ── Left Sidebar: Channel Navigation ── */}
      <div className="w-64 border-r border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col shrink-0">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Channels</span>
          </div>
          <button
            onClick={() => setIsCreatingChannel(true)}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition"
            title="Create Channel"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Filter */}
        <div className="px-3 pt-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Find a channel..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg pl-8 pr-2.5 py-1 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Channels List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChannels.map((ch) => {
            const isActive = ch.id === activeChannelId;
            return (
              <button
                key={ch.id}
                onClick={() => setActiveChannelId(ch.id)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {ch.isPrivate ? (
                    <Lock className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  ) : (
                    <Hash className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  )}
                  <span className="truncate">{ch.name}</span>
                </div>
                {Boolean(ch.unreadCount && ch.unreadCount > 0 && !isActive) && (
                  <span className="px-1.5 py-0.5 rounded-full bg-blue-500 text-[10px] font-bold text-white shrink-0">
                    {ch.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Center: Main Message Stream ── */}
      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-950">
        {/* Channel Header */}
        {activeChannel ? (
          <div className="h-14 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between bg-white dark:bg-slate-950 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {activeChannel.isPrivate ? (
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <Hash className="w-4 h-4 text-slate-500 shrink-0" />
              )}
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {activeChannel.name}
              </h2>
              {activeChannel.topic && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                    {activeChannel.topic}
                  </p>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Users className="w-3.5 h-3.5" />
              <span>{activeChannel.memberCount || 1} members</span>
            </div>
          </div>
        ) : (
          <div className="h-14 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center">
            <span className="text-sm text-slate-400">Select a channel</span>
          </div>
        )}

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {isLoadingMessages ? (
            <div className="flex items-center justify-center h-full text-xs text-slate-400">
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-400">
              <Hash className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Welcome to #{activeChannel?.name || 'the channel'}!
              </p>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                This is the start of the #{activeChannel?.name} channel. Send a message to start the conversation.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className="group relative flex gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 -mx-3 px-3 py-1.5 rounded-xl transition"
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                  {msg.sender?.avatarUrl ? (
                    <img
                      src={msg.sender.avatarUrl}
                      alt={msg.sender.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    msg.sender?.name?.[0]?.toUpperCase() || 'U'
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {msg.sender?.name || 'User'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {msg.editedAt && (
                      <span className="text-[10px] text-slate-400 italic">(edited)</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed break-words whitespace-pre-wrap">
                    {msg.body}
                  </div>

                  {/* Reactions */}
                  {Boolean(msg.reactions && msg.reactions.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {msg.reactions!.map((r) => (
                        <button
                          key={r.emoji}
                          onClick={() => handleToggleReaction(msg.id, r.emoji)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition ${
                            r.hasReacted
                              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span>{r.emoji}</span>
                          <span>{r.count}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Thread reply summary button */}
                  {Boolean(msg.replyCount && msg.replyCount > 0) && (
                    <button
                      onClick={() => setActiveThreadRoot(msg)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-2"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{msg.replyCount} {msg.replyCount === 1 ? 'reply' : 'replies'}</span>
                    </button>
                  )}
                </div>

                {/* Quick actions popup on hover */}
                <div className="absolute right-3 top-1 opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1 shadow-sm transition">
                  {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => handleToggleReaction(msg.id, emoji)}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-xs"
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    onClick={() => setActiveThreadRoot(msg)}
                    className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded text-xs"
                    title="Reply in thread"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Typing indicator */}
        {typingUsers.size > 0 && (
          <div className="px-6 py-1 text-[11px] text-slate-400 italic">
            Someone is typing...
          </div>
        )}

        {/* Message Input Box */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
          <form
            onSubmit={handleSendMessage}
            className="border border-slate-200 dark:border-slate-800 rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 transition bg-white dark:bg-slate-900"
          >
            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (socketRef.current && activeChannelId) {
                  socketRef.current.emit('channel:typing', { channelId: activeChannelId });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={`Message #${activeChannel?.name || 'channel'}`}
              className="w-full px-3 py-2 text-xs bg-transparent border-none focus:outline-none text-slate-900 dark:text-slate-100 placeholder-slate-400 resize-none"
            />
            <div className="px-3 py-1.5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/60">
              <div className="flex items-center gap-1 text-slate-400">
                <button type="button" className="p-1 hover:text-slate-600 rounded">
                  <Smile className="w-4 h-4" />
                </button>
                <button type="button" className="p-1 hover:text-slate-600 rounded">
                  <Paperclip className="w-4 h-4" />
                </button>
              </div>
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg transition"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ── Right Drawer: Thread View ── */}
      {activeThreadRoot && (
        <div className="w-80 border-l border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-950 shrink-0">
          <div className="h-14 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Thread</span>
            <button
              onClick={() => setActiveThreadRoot(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Root message */}
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {activeThreadRoot.sender?.name || 'User'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(activeThreadRoot.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200">{activeThreadRoot.body}</p>
            </div>

            {/* Thread Replies */}
            {threadMessages.map((reply) => (
              <div key={reply.id} className="flex gap-2.5">
                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                  {reply.sender?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {reply.sender?.name || 'User'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5">{reply.body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Thread input */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800">
            <form onSubmit={handleSendThreadReply} className="flex gap-2">
              <input
                type="text"
                value={threadInputText}
                onChange={(e) => setThreadInputText(e.target.value)}
                placeholder="Reply in thread..."
                className="flex-1 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={!threadInputText.trim()}
                className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg transition"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Create Channel Modal ── */}
      {isCreatingChannel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Create a channel</h3>
              <button onClick={() => setIsCreatingChannel(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Name
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. plan-launch"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Topic (optional)
                </label>
                <input
                  type="text"
                  placeholder="What is this channel about?"
                  value={newChannelTopic}
                  onChange={(e) => setNewChannelTopic(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-800 rounded-xl">
                <div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Make private</span>
                  <p className="text-[11px] text-slate-400">Only invited members can view this channel</p>
                </div>
                <input
                  type="checkbox"
                  checked={newChannelPrivate}
                  onChange={(e) => setNewChannelPrivate(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingChannel(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newChannelName.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

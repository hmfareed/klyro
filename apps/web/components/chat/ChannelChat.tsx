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
  ChevronDown,
  ChevronRight,
  X,
  Users,
  Info,
  MoreVertical,
  Check,
  Search,
  Sparkles,
  Video,
  CheckSquare,
  FolderKanban,
  FileText,
  Trash2,
  Edit2,
  ExternalLink,
  Shield,
  Circle,
} from 'lucide-react';
import type { ChannelResponse, ChannelMessageResponse, ChannelType, MessageAttachment } from '@klyro/types';
import { useAuth } from '@/lib/auth-context';

interface ChannelChatProps {
  workspaceId: string;
  projectId?: string;
  initialChannelId?: string;
  projects?: any[];
  teams?: any[];
  members?: any[];
  onStartMeeting?: (params?: { title?: string; projectId?: string }) => void;
  onSelectTask?: (taskId: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '🎉', '🚀', '👀'];

export function ChannelChat({
  workspaceId,
  projectId,
  initialChannelId,
  projects = [],
  teams = [],
  members = [],
  onStartMeeting,
  onSelectTask,
}: ChannelChatProps) {
  const { user } = useAuth();
  const [channels, setChannels] = useState<ChannelResponse[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(initialChannelId || null);
  const [messages, setMessages] = useState<ChannelMessageResponse[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  // Thread state
  const [activeThreadRoot, setActiveThreadRoot] = useState<ChannelMessageResponse | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChannelMessageResponse[]>([]);
  const [threadInputText, setThreadInputText] = useState('');

  // Channel creation state
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelTopic, setNewChannelTopic] = useState('');
  const [newChannelPrivate, setNewChannelPrivate] = useState(false);
  const [newChannelType, setNewChannelType] = useState<ChannelType>('workspace');
  const [newChannelTeamId, setNewChannelTeamId] = useState<string>('');
  const [newChannelProjectId, setNewChannelProjectId] = useState<string>('');

  // Editing state
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editMessageBody, setEditMessageBody] = useState('');

  // Attachments
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Realtime & Filter
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [filterQuery, setFilterQuery] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Collapsible sidebar sections
  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    org: true,
    teams: true,
    projects: true,
    dms: true,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<any>(null);

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // 1. Fetch Channels
  const fetchChannels = useCallback(async () => {
    try {
      const url = new URL('/api/v1/channels', window.location.origin);
      url.searchParams.set('workspaceId', workspaceId);

      const res = await fetch(url.toString());
      if (res.ok) {
        const json = await res.json();
        const incoming: ChannelResponse[] = json.data || [];
        setChannels((prev) => {
          const incomingIds = new Set(incoming.map((c) => c.id));
          const retained = prev.filter((c) => !incomingIds.has(c.id));
          const combined = [...incoming, ...retained];
          const seenDms = new Set<string>();
          return combined.filter((c) => {
            if (c.type === 'dm') {
              const k = `${c.workspaceId}:${c.name.trim().toLowerCase()}`;
              if (seenDms.has(k)) return false;
              seenDms.add(k);
            }
            return true;
          });
        });
        setActiveChannelId((prev) => {
          if (prev) return prev;
          if (initialChannelId && incoming.some((c) => c.id === initialChannelId)) return initialChannelId;
          return incoming[0]?.id || null;
        });
      }
    } catch (err) {
      console.error('Failed to fetch channels', err);
    }
  }, [workspaceId, initialChannelId]);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels]);

  // 2. Fetch Messages for Active Channel
  const fetchMessages = useCallback(async (channelId: string) => {
    setIsLoadingMessages(true);
    try {
      const res = await fetch(`/api/v1/channels/${channelId}/messages`);
      if (res.ok) {
        const json = await res.json();
        setMessages(json.data || []);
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

  // 3. Fetch Thread Messages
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

  // 4. Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 5. Socket Connection for Real-Time Messages & Events
  useEffect(() => {
    let socket: any = null;
    try {
      const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4000';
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
              if (activeThreadRoot && activeThreadRoot.id === newMsg.threadRootId) {
                setThreadMessages((prev) => [...prev, newMsg]);
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === newMsg.threadRootId ? { ...m, replyCount: (m.replyCount || 0) + 1 } : m
                )
              );
            } else {
              setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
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
              m.id === messageId
                ? { ...m, body: 'This message was deleted.', deletedAt: new Date().toISOString() }
                : m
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

  useEffect(() => {
    if (socketRef.current && activeChannelId) {
      socketRef.current.emit('room:join', { type: 'channel', id: activeChannelId });
    }
  }, [activeChannelId]);

  // Send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && pendingAttachments.length === 0) || !activeChannelId) return;

    const body = inputText.trim();
    const attachments = [...pendingAttachments];
    setInputText('');
    setPendingAttachments([]);

    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: body || '(attachment)', attachments }),
      });
      if (res.ok) {
        const json = await res.json();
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

  // Edit message
  const handleSaveEditMessage = async (messageId: string) => {
    if (!activeChannelId || !editMessageBody.trim()) return;
    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages/${messageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: editMessageBody.trim() }),
      });
      if (res.ok) {
        const json = await res.json();
        setMessages((prev) => prev.map((m) => (m.id === messageId ? json.data : m)));
        setEditingMessageId(null);
      }
    } catch (err) {
      console.error('Failed to edit message', err);
    }
  };

  // Delete message
  const handleDeleteMessage = async (messageId: string) => {
    if (!activeChannelId) return;
    if (!confirm('Are you sure you want to delete this message?')) return;
    try {
      const res = await fetch(`/api/v1/channels/${activeChannelId}/messages/${messageId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, body: 'This message was deleted.', deletedAt: new Date().toISOString() }
              : m
          )
        );
      }
    } catch (err) {
      console.error('Failed to delete message', err);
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
          projectId: newChannelType === 'project' ? newChannelProjectId || projectId : undefined,
          teamId: newChannelType === 'team' ? newChannelTeamId : undefined,
          name: newChannelName.trim().replace(/^#+/, ''),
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
        setNewChannelType('workspace');
      }
    } catch (err) {
      console.error('Failed to create channel', err);
    }
  };

  // Open Direct Message channel or create it
  const handleOpenDM = async (memberUser: any) => {
    const targetUserId =
      memberUser?.userId ||
      memberUser?.user?.id ||
      memberUser?.user?._id ||
      memberUser?.id ||
      memberUser?._id;
    const currentUserId = user?.id || (user as any)?._id;
    if (!targetUserId || targetUserId === currentUserId) return;

    const dmName =
      memberUser?.user?.name ||
      memberUser?.name ||
      memberUser?.username ||
      memberUser?.user?.username ||
      'Direct Message';

    const existingDM = channels.find(
      (c) =>
        (c.type === 'dm' || c.type === 'group') &&
        (c.name.toLowerCase() === dmName.toLowerCase() ||
          c.slug.toLowerCase() === dmName.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
    );

    if (existingDM) {
      setActiveChannelId(existingDM.id);
      return;
    }

    try {
      const res = await fetch('/api/v1/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name: dmName,
          type: 'dm',
          isPrivate: true,
          memberIds: [targetUserId],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const ch = json.data;
        if (ch) {
          setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
          setActiveChannelId(ch.id);
        }
      }
    } catch (err) {
      console.error('Failed to create or open DM channel', err);
    }
  };

  // Handle File upload
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    const newAtt: MessageAttachment = {
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
      url: URL.createObjectURL(file),
    };
    setPendingAttachments((prev) => [...prev, newAtt]);
  };

  // Rich Klyro Object References Parser (§21)
  const renderRichBody = (body: string) => {
    const regex = /(KLY-\d+|#task-[a-zA-Z0-9_-]+|@[a-zA-Z0-9_.-]+|https?:\/\/[^\s]+)/g;
    const parts = body.split(regex);

    return parts.map((part, index) => {
      if (!part) return null;

      // Task reference: KLY-123
      if (/^KLY-\d+$/i.test(part) || /^#task-/i.test(part)) {
        return (
          <button
            key={index}
            type="button"
            onClick={() => onSelectTask?.(part)}
            className="inline-flex items-center gap-1 px-2 py-0.5 mx-1 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-mono text-[11px] font-semibold hover:bg-blue-100 transition align-baseline shadow-2xs"
            title={`View Task ${part}`}
          >
            <CheckSquare className="w-3 h-3 text-blue-600" />
            <span>{part}</span>
          </button>
        );
      }

      // Mention: @user or @everyone
      if (part.startsWith('@')) {
        return (
          <span
            key={index}
            className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold text-[11px]"
          >
            {part}
          </span>
        );
      }

      // Link: http:// or https://
      if (part.startsWith('http://') || part.startsWith('https://')) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 dark:text-blue-400 underline hover:text-blue-800 break-all"
          >
            {part}
          </a>
        );
      }

      return <span key={index}>{part}</span>;
    });
  };

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  // Categorize channels (§4, §7, §8, §9)
  const orgChannels = channels.filter((c) => c.type === 'workspace');
  const teamChannels = channels.filter((c) => c.type === 'team');
  const projectChannels = channels.filter((c) => c.type === 'project');

  // Deduplicate DM channels defensively
  const dmChannelsMap = new Map<string, ChannelResponse>();
  channels
    .filter((c) => c.type === 'dm' || c.type === 'group')
    .forEach((c) => {
      const key = c.name.trim().toLowerCase();
      if (!dmChannelsMap.has(key) || c.id === activeChannelId) {
        dmChannelsMap.set(key, c);
      }
    });
  const dmChannels = Array.from(dmChannelsMap.values());

  const filteredChannels = (list: ChannelResponse[]) =>
    list.filter((c) => c.name.toLowerCase().includes(filterQuery.toLowerCase()));

  return (
    <div className="flex h-full w-full bg-white dark:bg-surface-sunken overflow-hidden font-sans border-t border-slate-200 dark:border-line-soft">
      {/* ── Left Sidebar: Channel & DM Navigation (§4) ── */}
      <div className="w-64 border-r border-slate-200 dark:border-line-soft bg-slate-50/70 dark:bg-surface/50 flex flex-col shrink-0">
        {/* Header */}
        <div className="p-3 border-b border-slate-200 dark:border-line-soft flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-bold text-slate-900 dark:text-ink-primary">Klyro Chat</span>
          </div>
          <button
            onClick={() => setIsCreatingChannel(true)}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-500 transition"
            title="Create Channel"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-3 pt-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Jump to or search..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-600 placeholder-slate-400 focus:outline-none focus:border-blue-500 shadow-2xs"
            />
          </div>
        </div>

        {/* Channel Categories */}
        <div className="flex-1 overflow-y-auto p-2 space-y-3">
          {/* 1. Organization Channels (§7) */}
          <div>
            <button
              onClick={() => toggleSection('org')}
              className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
            >
              <span>Channels</span>
              {expandedSections.org ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            {expandedSections.org && (
              <div className="mt-0.5 space-y-0.5">
                {filteredChannels(orgChannels).map((ch) => {
                  const isActive = ch.id === activeChannelId;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setActiveChannelId(ch.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                        isActive
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-700 dark:text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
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
                        <span className="px-1.5 py-0.2 rounded-full bg-blue-500 text-[10px] font-bold text-white shrink-0">
                          {ch.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Team Channels (§8) */}
          {(teamChannels.length > 0 || teams.length > 0) && (
            <div>
              <button
                onClick={() => toggleSection('teams')}
                className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
              >
                <span>Teams</span>
                {expandedSections.teams ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
              {expandedSections.teams && (
                <div className="mt-0.5 space-y-0.5">
                  {filteredChannels(teamChannels).map((ch) => {
                    const isActive = ch.id === activeChannelId;
                    return (
                      <button
                        key={ch.id}
                        onClick={() => setActiveChannelId(ch.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'text-slate-700 dark:text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Users className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span className="truncate">{ch.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. Project Channels (§9) */}
          {projectChannels.length > 0 && (
            <div>
              <button
                onClick={() => toggleSection('projects')}
                className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
              >
                <span>Projects</span>
                {expandedSections.projects ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
              {expandedSections.projects && (
                <div className="mt-0.5 space-y-0.5">
                  {filteredChannels(projectChannels).map((ch) => {
                    const isActive = ch.id === activeChannelId;
                    return (
                      <button
                        key={ch.id}
                        onClick={() => setActiveChannelId(ch.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'text-slate-700 dark:text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FolderKanban className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span className="truncate">{ch.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. Direct Messages (§5) */}
          <div>
            <button
              onClick={() => toggleSection('dms')}
              className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
            >
              <span>Direct Messages</span>
              {expandedSections.dms ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            {expandedSections.dms && (
              <div className="mt-0.5 space-y-0.5">
                {/* Active DM Channels */}
                {filteredChannels(dmChannels).map((ch) => {
                  const isActive = ch.id === activeChannelId;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setActiveChannelId(ch.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                        isActive
                          ? 'bg-blue-600 text-white font-semibold shadow-xs'
                          : 'text-slate-700 dark:text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <span className="truncate">{ch.name}</span>
                      </div>
                      {Boolean(ch.unreadCount && ch.unreadCount > 0 && !isActive) && (
                        <span className="px-1.5 py-0.2 rounded-full bg-blue-500 text-[10px] font-bold text-white shrink-0">
                          {ch.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Workspace Teammates list for 1-click DM (who don't already have an open DM) */}
                {members
                  .filter((m) => {
                    const mid = m.userId || m.user?.id || m.user?._id || m.id;
                    const curId = user?.id || (user as any)?._id;
                    if (!mid || mid === curId) return false;
                    const mName = (m.user?.name || m.name || m.username || '').toLowerCase();
                    return !dmChannels.some(
                      (dm) => dm.name.toLowerCase() === mName
                    );
                  })
                  .slice(0, 10)
                  .map((m) => {
                    const mName = m.user?.name || m.name || m.username || 'Teammate';
                    const targetId = m.userId || m.user?.id || m.user?._id || m.id;
                    return (
                      <button
                        key={targetId}
                        onClick={() => handleOpenDM(m.user || m)}
                        className="w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-500 hover:bg-slate-200/40 dark:hover:bg-slate-800/40 transition truncate group"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-surface-hover group-hover:bg-emerald-500 shrink-0 transition" />
                          <span className="truncate">{mName}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition">
                          Message
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Center: Main Message Stream ── */}
      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-surface-sunken">
        {/* Channel Header */}
        {activeChannel ? (
          <div className="h-14 border-b border-slate-200 dark:border-line-soft px-6 flex items-center justify-between bg-white/80 backdrop-blur-md shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1.5">
                {activeChannel.type === 'dm' ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                ) : activeChannel.isPrivate ? (
                  <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <Hash className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <h2 className="text-sm font-bold text-slate-900 dark:text-ink-primary truncate">
                  {activeChannel.type === 'dm' ? activeChannel.name : `#${activeChannel.name.replace(/^#+/, '')}`}
                </h2>
              </div>
              {activeChannel.topic && (
                <>
                  <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
                  <p className="text-xs text-slate-500 dark:text-slate-500 truncate max-w-sm hidden sm:inline">
                    {activeChannel.topic}
                  </p>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              {/* Start Instant Meeting / Huddle Button (§6, §26) */}
              <button
                type="button"
                onClick={() => {
                  onStartMeeting?.({
                    title: activeChannel.type === 'dm' ? `${activeChannel.name} Huddle` : `#${activeChannel.name} Huddle`,
                    projectId: activeChannel.projectId || projectId,
                  });
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
                title="Start Instant Video Meeting for this Channel"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Start Huddle</span>
              </button>

              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-500">
                <Users className="w-3.5 h-3.5" />
                <span>{activeChannel.memberCount || 1}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-14 border-b border-slate-200 dark:border-line-soft px-6 flex items-center">
            <span className="text-sm text-slate-400">Select a channel to begin</span>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {isLoadingMessages ? (
            <div className="flex items-center justify-center h-full text-xs text-slate-400">
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-400">
              <Hash className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-2 stroke-[1.5]" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-500">
                Welcome to #{activeChannel?.name || 'the channel'}!
              </p>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Start the discussion, share project updates, or mention tasks like <code className="font-mono text-blue-500">KLY-101</code>.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAuthor = msg.senderId === user?.id;
              const isDeleted = Boolean(msg.deletedAt);
              const isEditing = editingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className="group relative flex gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 -mx-3 px-3 py-2 rounded-xl transition"
                >
                  {/* Sender Avatar */}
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

                  {/* Message Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                        {msg.sender?.name || 'User'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {msg.editedAt && !isDeleted && (
                        <span className="text-[10px] text-slate-400 italic">(edited)</span>
                      )}
                    </div>

                    {/* Inline Edit Form */}
                    {isEditing ? (
                      <div className="mt-1 space-y-2">
                        <textarea
                          rows={2}
                          value={editMessageBody}
                          onChange={(e) => setEditMessageBody(e.target.value)}
                          className="w-full p-2 text-xs border border-blue-500 rounded-lg bg-white dark:bg-surface text-slate-900 dark:text-ink-primary focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSaveEditMessage(msg.id)}
                            className="px-2.5 py-1 bg-blue-600 text-white rounded text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingMessageId(null)}
                            className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`text-xs mt-0.5 leading-relaxed break-words whitespace-pre-wrap ${
                          isDeleted ? 'italic text-slate-400' : 'text-slate-800 dark:text-slate-600'
                        }`}
                      >
                        {isDeleted ? 'This message was deleted.' : renderRichBody(msg.body)}
                      </div>
                    )}

                    {/* Attachments preview */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {msg.attachments.map((att, idx) => (
                          <a
                            key={att.url || idx}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2 p-2 bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft rounded-xl text-xs hover:border-blue-400 transition"
                          >
                            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                            <span className="font-medium text-slate-800 dark:text-slate-600 truncate max-w-[160px]">
                              {att.name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {Math.round(att.size / 1024)} KB
                            </span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Reactions Pill List */}
                    {Boolean(msg.reactions && msg.reactions.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {msg.reactions!.map((r) => (
                          <button
                            key={r.emoji}
                            onClick={() => handleToggleReaction(msg.id, r.emoji)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border transition ${
                              r.hasReacted
                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold'
                                : 'bg-slate-100 dark:bg-surface-hover border-slate-200 dark:border-line text-slate-600 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <span>{r.emoji}</span>
                            <span>{r.count}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Thread reply counter button */}
                    {Boolean(msg.replyCount && msg.replyCount > 0) && (
                      <button
                        onClick={() => setActiveThreadRoot(msg)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-2"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          {msg.replyCount} {msg.replyCount === 1 ? 'reply' : 'replies'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Actions Popup on Hover */}
                  {!isDeleted && (
                    <div className="absolute right-3 top-2 opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-lg p-1 shadow-sm transition">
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

                      {isAuthor && (
                        <>
                          <button
                            onClick={() => {
                              setEditingMessageId(msg.id);
                              setEditMessageBody(msg.body);
                            }}
                            className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded text-xs"
                            title="Edit message"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="p-1 text-red-500 hover:text-red-700 rounded text-xs"
                            title="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Typing indicator */}
        {typingUsers.size > 0 && (
          <div className="px-6 py-1 text-[11px] text-slate-400 italic">
            Teammate is typing...
          </div>
        )}

        {/* Message Composer (§12) */}
        <div className="p-4 border-t border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken">
          {/* Pending attachments banner */}
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {pendingAttachments.map((att, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-lg text-xs"
                >
                  <FileText className="w-3 h-3" />
                  <span className="truncate max-w-[120px]">{att.name}</span>
                  <button
                    onClick={() => setPendingAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                    className="p-0.5 hover:text-red-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSendMessage}
            className="border border-slate-200 dark:border-line-soft rounded-xl focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10 transition bg-white dark:bg-surface shadow-2xs"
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
              placeholder={`Message #${activeChannel?.name || 'channel'} (mention tasks like KLY-101)`}
              className="w-full px-3 py-2 text-xs bg-transparent border-none focus:outline-none text-slate-900 dark:text-ink-primary placeholder-slate-400 resize-none"
            />

            <div className="px-3 py-1.5 flex items-center justify-between border-t border-slate-100 dark:border-line-soft/60">
              <div className="flex items-center gap-1 text-slate-400">
                {/* Emoji popover button */}
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="p-1 hover:text-slate-600 rounded transition"
                  title="Insert Emoji"
                >
                  <Smile className="w-4 h-4" />
                </button>

                {/* File Attachment */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1 hover:text-slate-600 rounded transition"
                  title="Attach File"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                />

                {/* Quick Task Chip helper */}
                <button
                  type="button"
                  onClick={() => setInputText((prev) => `${prev} KLY-`)}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Reference a Task"
                >
                  + Task
                </button>
              </div>

              {/* Emoji quick row */}
              {showEmojiPicker && (
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-surface-hover px-2 py-0.5 rounded-lg">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setInputText((prev) => `${prev} ${emoji}`);
                        setShowEmojiPicker(false);
                      }}
                      className="text-xs hover:scale-125 transition"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={!inputText.trim() && pendingAttachments.length === 0}
                className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg transition"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ── Right Drawer: Thread View (§19) ── */}
      {activeThreadRoot && (
        <div className="w-80 border-l border-slate-200 dark:border-line-soft flex flex-col bg-white dark:bg-surface-sunken shrink-0">
          <div className="h-14 border-b border-slate-200 dark:border-line-soft px-4 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-600">Thread Discussion</span>
            <button
              onClick={() => setActiveThreadRoot(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Root message */}
            <div className="border-b border-slate-100 dark:border-line-soft pb-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-slate-900 dark:text-ink-primary">
                  {activeThreadRoot.sender?.name || 'User'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(activeThreadRoot.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-600">{renderRichBody(activeThreadRoot.body)}</p>
            </div>

            {/* Thread Replies */}
            {threadMessages.map((reply) => (
              <div key={reply.id} className="flex gap-2.5">
                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                  {reply.sender?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary">
                      {reply.sender?.name || 'User'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(reply.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-600 mt-0.5">{renderRichBody(reply.body)}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Thread reply input */}
          <div className="p-3 border-t border-slate-200 dark:border-line-soft">
            <form onSubmit={handleSendThreadReply} className="flex gap-2">
              <input
                type="text"
                value={threadInputText}
                onChange={(e) => setThreadInputText(e.target.value)}
                placeholder="Reply in thread..."
                className="flex-1 border border-slate-200 dark:border-line-soft bg-white dark:bg-surface rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-ink-primary focus:outline-none focus:border-blue-500"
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
          <div className="bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-ink-primary">Create a channel</h3>
              <button onClick={() => setIsCreatingChannel(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} className="space-y-4">
              {/* Channel Scope Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-500 mb-1">
                  Channel Scope
                </label>
                <select
                  value={newChannelType}
                  onChange={(e) => setNewChannelType(e.target.value as ChannelType)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-ink-primary"
                >
                  <option value="workspace">Organization Channel (Public)</option>
                  <option value="team">Team Channel</option>
                  <option value="project">Project Channel</option>
                </select>
              </div>

              {/* Team Selector if team scope */}
              {newChannelType === 'team' && teams.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-500 mb-1">
                    Select Team
                  </label>
                  <select
                    value={newChannelTeamId}
                    onChange={(e) => setNewChannelTeamId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-ink-primary"
                  >
                    <option value="">Select a team...</option>
                    {teams.map((t) => (
                      <option key={t.id || t._id} value={t.id || t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Project Selector if project scope */}
              {newChannelType === 'project' && projects.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-500 mb-1">
                    Select Project
                  </label>
                  <select
                    value={newChannelProjectId}
                    onChange={(e) => setNewChannelProjectId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-ink-primary"
                  >
                    <option value="">Select a project...</option>
                    {projects.map((p) => (
                      <option key={p.id || p._id} value={p.id || p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-500 mb-1">
                  Name
                </label>
                <div className="relative">
                  <Hash className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. backend-sync"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-ink-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-500 mb-1">
                  Topic (optional)
                </label>
                <input
                  type="text"
                  placeholder="What is this channel about?"
                  value={newChannelTopic}
                  onChange={(e) => setNewChannelTopic(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-line-soft bg-white dark:bg-surface-sunken rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-ink-primary"
                />
              </div>

              <div className="flex items-center justify-between p-3 border border-slate-200 dark:border-line-soft rounded-xl">
                <div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-600">Make private</span>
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
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-500 hover:text-slate-800 rounded-xl"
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

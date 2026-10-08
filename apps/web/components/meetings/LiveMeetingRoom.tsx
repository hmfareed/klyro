'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  PhoneOff,
  MessageSquare,
  FileText,
  Users,
  CheckCircle2,
  Circle,
  Plus,
  ArrowRight,
  Hand,
  Sparkles,
  Loader2,
  X,
  Volume2,
  Send,
  Copy,
  Check,
  Shield,
  Radio,
  Share2,
  Lock,
  Unlock,
  Disc,
  UserCheck,
  UserX,
  UserMinus,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface LiveMeetingRoomProps {
  meetingId: string;
  projectId?: string;
  initialSettings?: {
    isMuted?: boolean;
    isVideoOff?: boolean;
  };
  onLeave?: () => void;
}

interface InMeetingChatMessage {
  id: string;
  meetingId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

interface ParticipantInfo {
  userId: string;
  userName: string;
  role: 'host' | 'co-host' | 'participant' | 'guest';
  isMuted?: boolean;
  isVideoOff?: boolean;
  isHandRaised?: boolean;
  isScreenSharing?: boolean;
}

interface WaitingParticipantInfo {
  userId: string;
  userName: string;
  knockedAt?: string;
}

export function LiveMeetingRoom({
  meetingId,
  projectId,
  initialSettings,
  onLeave,
}: LiveMeetingRoomProps) {
  const { user } = useAuth();
  const [meeting, setMeeting] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Audio / Video states
  const [isMuted, setIsMuted] = useState(initialSettings?.isMuted ?? false);
  const [isVideoOff, setIsVideoOff] = useState(initialSettings?.isVideoOff ?? false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  // Side Tab: 'chat' | 'notes' | 'agenda' | 'participants' | null
  const [activeSideTab, setActiveSideTab] = useState<'chat' | 'notes' | 'agenda' | 'participants' | null>('chat');
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // In-meeting Chat messages
  const [chatMessages, setChatMessages] = useState<InMeetingChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');

  // Meeting content states
  const [notes, setNotes] = useState('');
  const [agenda, setAgenda] = useState<any[]>([]);
  const [actionItems, setActionItems] = useState<any[]>([]);
  const [newAgendaText, setNewAgendaText] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Active Participants state
  const [participants, setParticipants] = useState<Map<string, ParticipantInfo>>(new Map());

  // Host moderation & Waiting room states (§12)
  const [isLocked, setIsLocked] = useState(false);
  const [waitingList, setWaitingList] = useState<WaitingParticipantInfo[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<any>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const isHost = meeting && (meeting.hostId?.toString?.() || meeting.hostId) === user?.id;
  const isCoHost = Boolean(
    meeting?.participants?.some(
      (p: any) => (p.userId?.toString?.() || p.userId) === user?.id && p.role === 'co-host'
    )
  );
  const canModerate = isHost || isCoHost;

  // Recording duration timer
  useEffect(() => {
    let interval: any = null;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  // 1. Fetch Meeting details
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/meetings/${meetingId}`);
        if (res.ok) {
          const json = await res.json();
          setMeeting(json.data);
          setNotes(json.data.notes || '');
          setAgenda(json.data.agenda || []);
          setActionItems(json.data.actionItems || []);
          setIsLocked(Boolean(json.data.isLocked));

          if (Array.isArray(json.data.waitingParticipants)) {
            setWaitingList(
              json.data.waitingParticipants.map((p: any) => ({
                userId: p.userId?.toString?.() || p.userId,
                userName: p.userName || 'Guest',
                knockedAt: p.knockedAt,
              }))
            );
          }

          if (json.data.recording?.status === 'recording') {
            setIsRecording(true);
            setRecordingDuration(json.data.recording.duration || 0);
          }

          // Initialize local participant
          const selfId = user?.id || 'self';
          const selfName = user?.name || user?.username || 'You';
          const hostId = json.data?.hostId?.toString?.() || json.data?.hostId;
          const selfRole = hostId === selfId ? 'host' : 'participant';

          setParticipants(new Map([[selfId, {
            userId: selfId,
            userName: selfName,
            role: selfRole,
            isMuted,
            isVideoOff,
            isHandRaised: false,
          }]]));
        }
      } catch (err: any) {
        setError(err.message || 'Failed to initialize meeting room');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [meetingId, user?.id, user?.name, user?.username, isMuted, isVideoOff]);

  // 2. Local Media setup (WebRTC getUserMedia)
  useEffect(() => {
    let active = true;
    async function setupCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;

        // Apply initial lobby settings
        if (isMuted) {
          stream.getAudioTracks().forEach((t) => (t.enabled = false));
        }
        if (isVideoOff) {
          stream.getVideoTracks().forEach((t) => (t.enabled = false));
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.warn('Camera/mic access not granted or unavailable:', err);
      }
    }
    setupCamera();

    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // 3. Realtime Socket Connection for In-Meeting Events
  useEffect(() => {
    let socket: any = null;
    const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4000';

    import('socket.io-client').then(({ io }) => {
      socket = io(realtimeUrl, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('room:join', { type: 'meeting', id: meetingId });
        socket.emit('meeting:join', {
          meetingId,
          userName: user?.name || user?.username || 'Participant',
        });
      });

      // Participant joined
      socket.on('meeting:participant-joined', (p: any) => {
        setParticipants((prev) => {
          const next = new Map(prev);
          next.set(p.userId, {
            userId: p.userId,
            userName: p.userName,
            role: 'participant',
          });
          return next;
        });
      });

      // Participant left
      socket.on('meeting:participant-left', (p: any) => {
        setParticipants((prev) => {
          const next = new Map(prev);
          next.delete(p.userId);
          return next;
        });
      });

      // In-Meeting Chat message
      socket.on('meeting:chat-message', (msg: InMeetingChatMessage) => {
        setChatMessages((prev) => [...prev, msg]);
        if (activeSideTab !== 'chat') {
          setUnreadChatCount((prev) => prev + 1);
        }
      });

      // Hand raise update
      socket.on('meeting:hand-raised', (data: { userId: string; raised: boolean }) => {
        setParticipants((prev) => {
          const next = new Map(prev);
          const current = next.get(data.userId);
          if (current) {
            next.set(data.userId, { ...current, isHandRaised: data.raised });
          }
          return next;
        });
      });

      // Live notes update
      socket.on('meeting:notes-updated', (data: { notes: string }) => {
        setNotes(data.notes);
      });

      // Meeting lock status changed (§12.3)
      socket.on('meeting:lock-changed', (data: { locked: boolean }) => {
        setIsLocked(data.locked);
      });

      // Recording status changed (§12.4)
      socket.on('meeting:recording-changed', (data: { action: 'start' | 'stop'; duration?: number }) => {
        if (data.action === 'start') {
          setIsRecording(true);
          setRecordingDuration(0);
        } else {
          setIsRecording(false);
        }
      });

      // Waiting participant arrived (§12.3)
      socket.on('meeting:waiting-user-arrived', (userData: { userId: string; userName: string; knockedAt?: string }) => {
        setWaitingList((prev) => {
          if (prev.some((p) => p.userId === userData.userId)) return prev;
          return [...prev, userData];
        });
      });

      // Participant admitted or denied by host
      socket.on('meeting:admitted', (data: { targetUserId: string; admit: boolean }) => {
        setWaitingList((prev) => prev.filter((p) => p.userId !== data.targetUserId));
      });

      // Participant force muted by host
      socket.on('meeting:force-muted', (data: { targetUserId: string }) => {
        if (data.targetUserId === user?.id) {
          setIsMuted(true);
          if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = false));
          }
        }
      });

      // Participant removed by host
      socket.on('meeting:removed', (data: { targetUserId: string }) => {
        if (data.targetUserId === user?.id) {
          alert('You have been removed from the meeting by the host.');
          localStreamRef.current?.getTracks().forEach((t) => t.stop());
          screenStreamRef.current?.getTracks().forEach((t) => t.stop());
          onLeave?.();
        }
      });

      // Meeting ended by host
      socket.on('meeting:ended', () => {
        alert('The host has ended the meeting.');
        localStreamRef.current?.getTracks().forEach((t) => t.stop());
        screenStreamRef.current?.getTracks().forEach((t) => t.stop());
        onLeave?.();
      });
    });

    return () => {
      if (socket) {
        socket.emit('meeting:leave', { meetingId });
        socket.disconnect();
      }
    };
  }, [meetingId, user?.id, user?.name, user?.username, activeSideTab, onLeave]);

  // Scroll chat to bottom when messages change
  useEffect(() => {
    if (activeSideTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeSideTab]);

  const toggleMic = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = isMuted));
    }
    setIsMuted(!isMuted);
    if (user?.id) {
      setParticipants((prev) => {
        const next = new Map(prev);
        const self = next.get(user.id);
        if (self) next.set(user.id, { ...self, isMuted: !isMuted });
        return next;
      });
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = isVideoOff));
    }
    setIsVideoOff(!isVideoOff);
    if (user?.id) {
      setParticipants((prev) => {
        const next = new Map(prev);
        const self = next.get(user.id);
        if (self) next.set(user.id, { ...self, isVideoOff: !isVideoOff });
        return next;
      });
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = screenStream;

        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = screenStream;
        }

        screenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          socketRef.current?.emit('meeting:screen-share', { meetingId, sharing: false });
        };

        setIsScreenSharing(true);
        socketRef.current?.emit('meeting:screen-share', { meetingId, sharing: true });
      } catch (err) {
        console.warn('Screen sharing cancelled', err);
      }
    } else {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      socketRef.current?.emit('meeting:screen-share', { meetingId, sharing: false });
    }
  };

  const toggleHandRaise = () => {
    const nextState = !isHandRaised;
    setIsHandRaised(nextState);
    socketRef.current?.emit('meeting:raise-hand', { meetingId, raised: nextState });
    if (user?.id) {
      setParticipants((prev) => {
        const next = new Map(prev);
        const self = next.get(user.id);
        if (self) next.set(user.id, { ...self, isHandRaised: nextState });
        return next;
      });
    }
  };

  // Send In-Meeting Chat Message
  const handleSendChatMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim()) return;

    const text = chatInput.trim();
    setChatInput('');

    if (socketRef.current) {
      socketRef.current.emit('meeting:chat', {
        meetingId,
        text,
        userName: user?.name || user?.username || 'You',
      });
    } else {
      // Local fallback
      setChatMessages((prev) => [
        ...prev,
        {
          id: `mc_${Date.now()}`,
          meetingId,
          senderId: user?.id || 'self',
          senderName: user?.name || 'You',
          text,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  };

  // Live notes debounced sync
  const handleNotesChange = (text: string) => {
    setNotes(text);
    socketRef.current?.emit('meeting:notes', { meetingId, notes: text });
    fetch(`/api/v1/meetings/${meetingId}/notes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: text }),
    }).catch(() => {});
  };

  // Agenda add
  const handleAddAgenda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgendaText.trim()) return;
    const text = newAgendaText.trim();
    setNewAgendaText('');

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add-agenda', text }),
      });
      if (res.ok) {
        const json = await res.json();
        setAgenda(json.data.agenda || []);
      }
    } catch (err) {
      console.error('Failed to add agenda item', err);
    }
  };

  // Agenda toggle
  const handleToggleAgenda = async (agendaId: string) => {
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle-agenda', agendaId }),
      });
      if (res.ok) {
        const json = await res.json();
        setAgenda(json.data.agenda || []);
      }
    } catch (err) {
      console.error('Failed to toggle agenda item', err);
    }
  };

  // Action item to task conversion
  const handleConvertToTask = async (actionItemId: string) => {
    if (!projectId) return;
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/notes`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'convert-to-task', actionItemId, projectId }),
      });
      if (res.ok) {
        setActionItems((prev) =>
          prev.map((a) => (a.id === actionItemId ? { ...a, done: true } : a))
        );
      }
    } catch (err) {
      console.error('Failed to convert action item to task', err);
    }
  };

  // Host Moderation Handlers (§12.3, §12.4)
  const handleToggleLock = async () => {
    const nextLocked = !isLocked;
    setIsLocked(nextLocked);
    try {
      await fetch(`/api/v1/meetings/${meetingId}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: nextLocked }),
      });
      socketRef.current?.emit('meeting:lock', { meetingId, locked: nextLocked });
    } catch (err) {
      console.error('Failed to toggle meeting lock', err);
    }
  };

  const handleToggleRecording = async () => {
    const action = isRecording ? 'stop' : 'start';
    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/recording`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, duration: recordingDuration }),
      });
      if (res.ok) {
        setIsRecording(!isRecording);
        if (action === 'start') setRecordingDuration(0);
        socketRef.current?.emit('meeting:recording', {
          meetingId,
          action,
          duration: recordingDuration,
        });
      }
    } catch (err) {
      console.error('Failed to toggle recording', err);
    }
  };

  const handleAdmitWaiting = async (targetUserId: string, admit: boolean) => {
    try {
      await fetch(`/api/v1/meetings/${meetingId}/waiting-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId, action: admit ? 'admit' : 'deny' }),
      });
      socketRef.current?.emit('meeting:admit', { meetingId, targetUserId, admit });
      setWaitingList((prev) => prev.filter((p) => p.userId !== targetUserId));
    } catch (err) {
      console.error('Failed to process waiting participant', err);
    }
  };

  const handleHostMute = (targetUserId: string) => {
    socketRef.current?.emit('meeting:host-mute', { meetingId, targetUserId });
  };

  const handleHostRemove = (targetUserId: string) => {
    if (!confirm('Are you sure you want to remove this participant from the meeting?')) return;
    socketRef.current?.emit('meeting:host-remove', { meetingId, targetUserId });
    setParticipants((prev) => {
      const next = new Map(prev);
      next.delete(targetUserId);
      return next;
    });
  };

  // End meeting for everyone (Host only, §32)
  const handleEndMeeting = async () => {
    if (!confirm('Are you sure you want to end this meeting for all participants?')) return;
    try {
      await fetch(`/api/v1/meetings/${meetingId}/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duration: recordingDuration }),
      });
    } catch (err) {
      console.error('Failed to end meeting on backend', err);
    }
    socketRef.current?.emit('meeting:end', { meetingId });
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    onLeave?.();
  };

  const copyMeetingInfo = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[500px] text-slate-400 space-y-3 bg-slate-950">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="text-xs font-medium">Entering secure Klyro WebRTC room...</span>
      </div>
    );
  }

  const participantList = Array.from(participants.values());

  return (
    <div className="flex h-full w-full bg-slate-950 font-sans overflow-hidden text-slate-100 select-none">
      {/* ── Main Video Stage ── */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Header Bar */}
        <div className="h-14 px-6 flex items-center justify-between bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 shrink-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h2 className="text-sm font-bold truncate text-white">
              {meeting?.title || 'Live Collaboration Meeting'}
            </h2>
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-[11px] text-slate-400 font-mono">
              <span>{meeting?.roomName || `room-${meetingId.slice(-6)}`}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Recording Indicator (§12.4) */}
            {isRecording && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-xs font-mono font-semibold animate-pulse mr-1">
                <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                <span>REC {Math.floor(recordingDuration / 60).toString().padStart(2, '0')}:{(recordingDuration % 60).toString().padStart(2, '0')}</span>
              </div>
            )}

            {/* Host: Lock Meeting Toggle (§12.3) */}
            {canModerate && (
              <button
                type="button"
                onClick={handleToggleLock}
                className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                  isLocked
                    ? 'bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
                title={isLocked ? 'Meeting is Locked (Knock required to enter)' : 'Meeting is Unlocked (Anyone with link can join)'}
              >
                {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{isLocked ? 'Locked' : 'Lock Room'}</span>
              </button>
            )}

            {/* Host: Recording Toggle (§12.4) */}
            {canModerate && (
              <button
                type="button"
                onClick={handleToggleRecording}
                className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                  isRecording
                    ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
                title={isRecording ? 'Stop Cloud Recording' : 'Start Cloud Recording'}
              >
                <Disc className={`w-3.5 h-3.5 ${isRecording ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{isRecording ? 'Stop Rec' : 'Record'}</span>
              </button>
            )}

            {/* Copy Meeting Link */}
            <button
              type="button"
              onClick={copyMeetingInfo}
              className="p-2 rounded-xl text-xs flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 text-slate-300 transition"
              title="Copy meeting link"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
            </button>

            {/* Participants Counter */}
            <button
              type="button"
              onClick={() => setActiveSideTab(activeSideTab === 'participants' ? null : 'participants')}
              className={`relative p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'participants'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{Math.max(1, participantList.length)}</span>
              {canModerate && waitingList.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center animate-pulse">
                  {waitingList.length}
                </span>
              )}
            </button>

            {/* In-Meeting Chat Toggle */}
            <button
              type="button"
              onClick={() => {
                setActiveSideTab(activeSideTab === 'chat' ? null : 'chat');
                setUnreadChatCount(0);
              }}
              className={`relative p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'chat'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Chat</span>
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {/* Agenda Toggle */}
            <button
              type="button"
              onClick={() => setActiveSideTab(activeSideTab === 'agenda' ? null : 'agenda')}
              className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'agenda'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Agenda</span>
            </button>

            {/* Live Notes Toggle */}
            <button
              type="button"
              onClick={() => setActiveSideTab(activeSideTab === 'notes' ? null : 'notes')}
              className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'notes'
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Notes</span>
            </button>
          </div>
        </div>

        {/* Floating Waiting Room Notification for Host (§12.3) */}
        {canModerate && waitingList.length > 0 && activeSideTab !== 'participants' && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-2xl bg-slate-900/95 border border-amber-500/40 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top duration-300">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="text-xs font-semibold text-slate-200">
              {waitingList.length} {waitingList.length === 1 ? 'person is' : 'people are'} in the waiting room
            </span>
            <button
              type="button"
              onClick={() => setActiveSideTab('participants')}
              className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition ml-2"
            >
              Admit
            </button>
          </div>
        )}

        {/* Video Grid & Stage */}
        <div className="flex-1 p-4 overflow-y-auto flex flex-col justify-center items-center gap-4">
          {/* If Screen Share is active, display in high-priority center container */}
          {isScreenSharing && (
            <div className="w-full max-w-4xl aspect-video bg-black rounded-2xl overflow-hidden border border-blue-500/50 shadow-2xl relative">
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
              <div className="absolute top-3 left-3 px-3 py-1 bg-black/70 backdrop-blur-md rounded-lg text-xs font-semibold text-blue-400 flex items-center gap-2">
                <Monitor className="w-3.5 h-3.5" />
                <span>You are sharing your screen</span>
              </div>
            </div>
          )}

          {/* Video Grid of Participants */}
          <div
            className={`w-full max-w-4xl grid gap-4 items-center justify-center ${
              isScreenSharing
                ? 'grid-cols-2 sm:grid-cols-3 max-h-48'
                : 'grid-cols-1 sm:grid-cols-2 flex-1'
            }`}
          >
            {/* Local User Tile */}
            <div className="relative aspect-video w-full bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex items-center justify-center">
              {isVideoOff ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-16 h-16 rounded-full bg-blue-600/30 border border-blue-500/40 text-blue-300 flex items-center justify-center text-xl font-bold">
                    {user?.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-xs text-slate-400 font-semibold">
                    {user?.name || 'You'} (Camera Off)
                  </span>
                </div>
              ) : (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              )}

              {/* Badges on tile */}
              <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-md rounded-lg text-xs font-semibold flex items-center gap-2">
                <span>{user?.name || 'You'}</span>
                {isHost && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                    Host
                  </span>
                )}
                {isMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
              </div>

              {isHandRaised && (
                <div className="absolute top-3 right-3 p-1.5 bg-amber-500 text-white rounded-lg shadow-lg animate-bounce">
                  <Hand className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Remote Participants Tiles (Mesh or Connected Teammates) */}
            {participantList
              .filter((p) => p.userId !== (user?.id || 'self'))
              .map((p) => (
                <div
                  key={p.userId}
                  className="relative aspect-video w-full bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl flex items-center justify-center"
                >
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-16 h-16 rounded-full bg-purple-600/20 border border-purple-500/40 text-purple-300 flex items-center justify-center text-xl font-bold">
                      {p.userName?.[0]?.toUpperCase() || 'P'}
                    </div>
                    <span className="text-xs text-slate-300 font-semibold">{p.userName}</span>
                  </div>

                  <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-md rounded-lg text-xs font-semibold flex items-center gap-2">
                    <span>{p.userName}</span>
                    {p.role === 'host' && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px] font-bold">
                        Host
                      </span>
                    )}
                  </div>

                  {p.isHandRaised && (
                    <div className="absolute top-3 right-3 p-1.5 bg-amber-500 text-white rounded-lg shadow-lg">
                      <Hand className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>

        {/* Bottom Call Controls Toolbar (§30) */}
        <div className="h-20 bg-slate-950/95 backdrop-blur-md border-t border-slate-800/80 px-6 flex items-center justify-center gap-2 sm:gap-3 shrink-0 z-20">
          {/* Mute Mic */}
          <button
            type="button"
            onClick={toggleMic}
            className={`p-3 sm:p-3.5 rounded-2xl transition ${
              isMuted
                ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Video Toggle */}
          <button
            type="button"
            onClick={toggleVideo}
            className={`p-3 sm:p-3.5 rounded-2xl transition ${
              isVideoOff
                ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title={isVideoOff ? 'Start Camera' : 'Stop Camera'}
          >
            {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>

          {/* Screen Share */}
          <button
            type="button"
            onClick={toggleScreenShare}
            className={`p-3 sm:p-3.5 rounded-2xl transition ${
              isScreenSharing
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
          >
            <Monitor className="w-5 h-5" />
          </button>

          {/* Raise Hand */}
          <button
            type="button"
            onClick={toggleHandRaise}
            className={`p-3 sm:p-3.5 rounded-2xl transition ${
              isHandRaised
                ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title="Raise Hand"
          >
            <Hand className="w-5 h-5" />
          </button>

          {/* Host Controls: End Meeting for All (§32) */}
          {isHost && (
            <button
              type="button"
              onClick={handleEndMeeting}
              className="px-3.5 py-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold transition"
              title="Host: End Meeting for All"
            >
              End for All
            </button>
          )}

          {/* Leave Call */}
          <button
            type="button"
            onClick={() => {
              localStreamRef.current?.getTracks().forEach((t) => t.stop());
              screenStreamRef.current?.getTracks().forEach((t) => t.stop());
              onLeave?.();
            }}
            className="p-3 sm:p-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl transition shadow-lg shadow-red-600/30 ml-2"
            title="Leave Meeting"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ── Collaborative Side Panel (§39, §44, §46) ── */}
      {activeSideTab && (
        <div className="w-80 sm:w-96 border-l border-slate-800 bg-slate-900/80 backdrop-blur-xl flex flex-col shrink-0 animate-in slide-in-from-right duration-200">
          {/* Panel Header */}
          <div className="h-14 border-b border-slate-800 px-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {activeSideTab === 'chat' && 'In-Meeting Chat'}
              {activeSideTab === 'notes' && 'Live Notes & Decisions'}
              {activeSideTab === 'agenda' && 'Meeting Agenda'}
              {activeSideTab === 'participants' && `Participants (${participantList.length})`}
            </span>
            <button
              type="button"
              onClick={() => setActiveSideTab(null)}
              className="p-1 text-slate-400 hover:text-white rounded-lg transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 1. In-Meeting Chat Tab (§39) */}
          {activeSideTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 p-6">
                    <MessageSquare className="w-10 h-10 stroke-[1.5] mb-2 text-slate-700" />
                    <p className="text-xs font-semibold text-slate-400">Welcome to Meeting Chat</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Messages sent here are visible to all meeting participants in real-time.
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg) => (
                    <div key={msg.id} className="space-y-0.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-bold text-slate-200">{msg.senderName}</span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2 leading-relaxed break-words">
                        {msg.text}
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Chat Input */}
              <div className="p-3 border-t border-slate-800 bg-slate-950/50">
                <form onSubmit={handleSendChatMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send a message to meeting..."
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl transition"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* 2. Live Notes Tab */}
          {activeSideTab === 'notes' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                  Live Minutes & Agreements (Auto-saved)
                </label>
                <textarea
                  rows={10}
                  value={notes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Type shared meeting minutes, key decisions, or architecture notes..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none font-mono"
                />
              </div>

              {/* Action items with 1-click Convert to Project Task */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
                  Action Items
                </span>
                {actionItems.map((ai) => (
                  <div
                    key={ai.id}
                    className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5"
                  >
                    <span className="text-xs text-slate-200 block">{ai.text}</span>
                    {projectId && !ai.done && (
                      <button
                        type="button"
                        onClick={() => handleConvertToTask(ai.id)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-400 hover:underline"
                      >
                        <span>Convert to Project Task</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                    {ai.done && (
                      <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Created as Project Task
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Meeting Agenda Tab */}
          {activeSideTab === 'agenda' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <form onSubmit={handleAddAgenda} className="flex gap-2">
                <input
                  type="text"
                  value={newAgendaText}
                  onChange={(e) => setNewAgendaText(e.target.value)}
                  placeholder="Add agenda topic..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={!newAgendaText.trim()}
                  className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>

              <div className="space-y-2">
                {agenda.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    No agenda items yet. Add topics to keep the team aligned.
                  </div>
                ) : (
                  agenda.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleToggleAgenda(item.id)}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                        item.done
                          ? 'bg-slate-950/40 border-slate-800 text-slate-500 line-through'
                          : 'bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <span className="text-xs">{item.text}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 4. Participants Tab (§12.3) */}
          {activeSideTab === 'participants' && (
            <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
              {/* Waiting Room Queue for Host / Co-host (§12.3) */}
              {canModerate && waitingList.length > 0 && (
                <div className="p-3 bg-amber-500/10 border-b border-amber-500/20">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Lock className="w-3 h-3" />
                      Waiting Room ({waitingList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        waitingList.forEach((w) => handleAdmitWaiting(w.userId, true));
                      }}
                      className="text-[10px] text-amber-300 hover:text-white underline font-semibold transition"
                    >
                      Admit All
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {waitingList.map((w) => (
                      <div
                        key={w.userId}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-900/90 border border-slate-800"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">
                            {w.userName?.[0]?.toUpperCase() || 'W'}
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-slate-200 truncate block">
                              {w.userName}
                            </span>
                            <span className="text-[10px] text-slate-400">Waiting to join</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          <button
                            type="button"
                            onClick={() => handleAdmitWaiting(w.userId, true)}
                            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white transition"
                            title="Admit to meeting"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdmitWaiting(w.userId, false)}
                            className="p-1.5 rounded-lg bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white transition"
                            title="Deny entry"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Participants List */}
              <div className="p-4 space-y-2 flex-1 overflow-y-auto">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block mb-1">
                  In this meeting ({participantList.length})
                </span>
                {participantList.map((p) => {
                  const isSelf = p.userId === (user?.id || 'self');
                  return (
                    <div
                      key={p.userId}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 group transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-xs font-bold shrink-0">
                          {p.userName?.[0]?.toUpperCase() || 'P'}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-200 truncate block">
                            {p.userName} {isSelf && '(You)'}
                          </span>
                          <span className="text-[10px] text-slate-500 capitalize">{p.role}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.isHandRaised && <Hand className="w-3.5 h-3.5 text-amber-400 animate-bounce" />}
                        {p.isMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}

                        {/* Host Moderation: Mute & Remove (§12) */}
                        {canModerate && !isSelf && (
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-1">
                            <button
                              type="button"
                              onClick={() => handleHostMute(p.userId)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition"
                              title="Mute participant"
                            >
                              <MicOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleHostRemove(p.userId)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition"
                              title="Remove from meeting"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

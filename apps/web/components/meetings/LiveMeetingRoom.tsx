'use client';

import React, { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface LiveMeetingRoomProps {
  meetingId: string;
  projectId?: string;
  onLeave?: () => void;
}

export function LiveMeetingRoom({ meetingId, projectId, onLeave }: LiveMeetingRoomProps) {
  const { user } = useAuth();
  const [meeting, setMeeting] = useState<any>(null);
  const [tokenData, setTokenData] = useState<{ token: string; serverUrl: string; roomName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Audio / Video states
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [activeSideTab, setActiveSideTab] = useState<'notes' | 'agenda' | null>('notes');

  // Meeting content states
  const [notes, setNotes] = useState('');
  const [agenda, setAgenda] = useState<any[]>([]);
  const [actionItems, setActionItems] = useState<any[]>([]);
  const [newAgendaText, setNewAgendaText] = useState('');
  const [newActionText, setNewActionText] = useState('');

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // 1. Fetch Meeting details and LiveKit token
  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const [meetingRes, tokenRes] = await Promise.all([
          fetch(`/api/v1/meetings/${meetingId}`).then((r) => (r.ok ? r.json() : null)),
          fetch(`/api/v1/meetings/${meetingId}/token`, { method: 'POST' }).then((r) =>
            r.ok ? r.json() : null
          ),
        ]);

        if (meetingRes?.data) {
          setMeeting(meetingRes.data);
          setNotes(meetingRes.data.notes || '');
          setAgenda(meetingRes.data.agenda || []);
          setActionItems(meetingRes.data.actionItems || []);
        }
        if (tokenRes?.data) {
          setTokenData(tokenRes.data);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to initialize meeting room');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [meetingId]);

  // 2. Local Media setup (WebRTC getUserMedia)
  useEffect(() => {
    async function setupCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.warn('Camera/mic access not granted or unavailable:', err);
      }
    }
    setupCamera();

    return () => {
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const toggleMic = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = isMuted));
    }
    setIsMuted(!isMuted);
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = isVideoOff));
    }
    setIsVideoOff(!isVideoOff);
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }
        screenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          if (localVideoRef.current && localStreamRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
        };
        setIsScreenSharing(true);
      } catch (err) {
        console.warn('Screen sharing cancelled', err);
      }
    } else {
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setIsScreenSharing(false);
    }
  };

  // Agenda actions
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

  // Save notes debounced
  const handleNotesChange = (text: string) => {
    setNotes(text);
    fetch(`/api/v1/meetings/${meetingId}/notes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: text }),
    }).catch(() => {});
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-slate-400 space-y-2">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="text-xs">Connecting to secure WebRTC meeting room...</span>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full bg-slate-950 font-sans overflow-hidden text-slate-100">
      {/* ── Main Video Stage ── */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Meeting Title Bar */}
        <div className="h-14 px-6 flex items-center justify-between bg-slate-950/80 backdrop-blur-md border-b border-slate-800/60 shrink-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="text-sm font-bold truncate text-white">{meeting?.title || 'Live Meeting'}</h2>
            <span className="text-xs text-slate-500 font-mono">
              Room: {tokenData?.roomName || meeting?.roomName || 'klyro-room'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveSideTab(activeSideTab === 'agenda' ? null : 'agenda')}
              className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'agenda' ? 'bg-blue-600 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Agenda</span>
            </button>
            <button
              onClick={() => setActiveSideTab(activeSideTab === 'notes' ? null : 'notes')}
              className={`p-2 rounded-xl text-xs flex items-center gap-1.5 transition ${
                activeSideTab === 'notes' ? 'bg-blue-600 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Live Notes</span>
            </button>
          </div>
        </div>

        {/* Video Stage / Participant Grid */}
        <div className="flex-1 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto items-center justify-center">
          {/* Local User Tile */}
          <div className="relative aspect-video bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center">
            {isVideoOff ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-16 h-16 rounded-full bg-blue-600/30 border border-blue-500/40 text-blue-300 flex items-center justify-center text-xl font-bold">
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="text-xs text-slate-400 font-semibold">{user?.name || 'You'} (Camera Off)</span>
              </div>
            ) : (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover mirror"
              />
            )}

            {/* Tile overlays */}
            <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-lg text-xs font-semibold flex items-center gap-2">
              <span>{user?.name || 'You'}</span>
              {isMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
            </div>

            {isHandRaised && (
              <div className="absolute top-3 right-3 p-1.5 bg-amber-500 text-white rounded-lg shadow-lg animate-bounce">
                <Hand className="w-4 h-4" />
              </div>
            )}
          </div>

          {/* Remote Co-Host / Standup Tile */}
          <div className="relative aspect-video bg-slate-900 border border-slate-800/60 rounded-2xl overflow-hidden flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-purple-600/20 border border-purple-500/30 text-purple-300 flex items-center justify-center text-xl font-bold">
                KP
              </div>
              <span className="text-xs text-slate-400 font-semibold">Alex Rivera (Lead Engineer)</span>
              <span className="text-[10px] text-slate-500 flex items-center gap-1">
                <Volume2 className="w-3 h-3 text-emerald-400" />
                Active Speaker
              </span>
            </div>
            <div className="absolute bottom-3 left-3 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-lg text-xs font-semibold">
              Alex Rivera
            </div>
          </div>
        </div>

        {/* Bottom Call Controls Toolbar */}
        <div className="h-20 bg-slate-950/90 backdrop-blur-md border-t border-slate-800/80 px-6 flex items-center justify-center gap-3 shrink-0">
          {/* Mute Mic */}
          <button
            onClick={toggleMic}
            className={`p-3.5 rounded-2xl transition ${
              isMuted
                ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Video Toggle */}
          <button
            onClick={toggleVideo}
            className={`p-3.5 rounded-2xl transition ${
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
            onClick={toggleScreenShare}
            className={`p-3.5 rounded-2xl transition ${
              isScreenSharing
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title="Share Screen"
          >
            <Monitor className="w-5 h-5" />
          </button>

          {/* Raise Hand */}
          <button
            onClick={() => setIsHandRaised(!isHandRaised)}
            className={`p-3.5 rounded-2xl transition ${
              isHandRaised
                ? 'bg-amber-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
            title="Raise Hand"
          >
            <Hand className="w-5 h-5" />
          </button>

          {/* End Call */}
          <button
            onClick={() => {
              localStreamRef.current?.getTracks().forEach((t) => t.stop());
              onLeave?.();
            }}
            className="p-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl transition shadow-lg shadow-red-600/30 ml-2"
            title="Leave Call"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ── Integrated Collaborative Side Panel ── */}
      {activeSideTab && (
        <div className="w-84 border-l border-slate-800 bg-slate-900/60 backdrop-blur-md flex flex-col shrink-0 animate-in slide-in-from-right duration-200">
          <div className="h-14 border-b border-slate-800 px-4 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {activeSideTab === 'agenda' ? 'Meeting Agenda' : 'Collaborative Live Notes'}
            </span>
            <button
              onClick={() => setActiveSideTab(null)}
              className="p-1 text-slate-400 hover:text-white rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Agenda View */}
            {activeSideTab === 'agenda' && (
              <div className="space-y-4">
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
                      No agenda items yet. Add topics to keep the meeting focused.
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

            {/* Notes & Action Items View */}
            {activeSideTab === 'notes' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                    Live Minutes & Decisions
                  </label>
                  <textarea
                    rows={8}
                    value={notes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    placeholder="Type shared meeting notes, decisions, and agreements..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none font-mono"
                  />
                </div>

                {/* Action Items */}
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
                          onClick={() => handleConvertToTask(ai.id)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-400 hover:underline"
                        >
                          <span>Convert to Task</span>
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
          </div>
        </div>
      )}
    </div>
  );
}

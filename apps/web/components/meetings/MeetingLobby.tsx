'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Camera,
  Volume2,
  Settings,
  ArrowLeft,
  Sparkles,
  Users,
  ShieldCheck,
  CheckCircle2,
  Shield,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface MeetingLobbyProps {
  meeting: any;
  onJoin: (settings: { isMuted: boolean; isVideoOff: boolean }) => void;
  onCancel: () => void;
  isLocked?: boolean;
  isHost?: boolean;
  isCoHost?: boolean;
  inWaitingRoom?: boolean;
  onWaitingRequested?: () => void;
}

export function MeetingLobby({
  meeting,
  onJoin,
  onCancel,
  isLocked: initialLocked = false,
  isHost = false,
  isCoHost = false,
  inWaitingRoom: initialInWaiting = false,
  onWaitingRequested,
}: MeetingLobbyProps) {
  const { user } = useAuth();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  // Waiting room & lock state (§12.3)
  const [isLocked, setIsLocked] = useState(initialLocked);
  const [isAdmitted, setIsAdmitted] = useState(false);
  const [waitingRequested, setWaitingRequested] = useState(initialInWaiting);
  const [isRequestingAdmit, setIsRequestingAdmit] = useState(false);

  // Device selectors
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDevice, setSelectedVideoDevice] = useState<string>('');
  const [selectedAudioDevice, setSelectedAudioDevice] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const socketRef = useRef<any>(null);

  // Initialize camera and mic preview
  useEffect(() => {
    let active = true;

    async function setupPreview() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;

        // Enumerate devices
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          if (active) {
            const vDevs = devices.filter((d) => d.kind === 'videoinput');
            const aDevs = devices.filter((d) => d.kind === 'audioinput');
            setVideoDevices(vDevs);
            setAudioDevices(aDevs);
            if (vDevs.length > 0 && !selectedVideoDevice) setSelectedVideoDevice(vDevs[0].deviceId);
            if (aDevs.length > 0 && !selectedAudioDevice) setSelectedAudioDevice(aDevs[0].deviceId);
          }
        } catch {
          // ignore device enumeration errors
        }

        const constraints: MediaStreamConstraints = {
          video: selectedVideoDevice ? { deviceId: { exact: selectedVideoDevice } } : true,
          audio: selectedAudioDevice ? { deviceId: { exact: selectedAudioDevice } } : true,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        // Setup audio level meter
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            const audioCtx = new AudioContextClass();
            audioContextRef.current = audioCtx;
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            const source = audioCtx.createMediaStreamSource(stream);
            source.connect(analyser);

            const dataArray = new Uint8Array(analyser.frequencyBinCount);
            const checkLevel = () => {
              if (!active) return;
              analyser.getByteFrequencyData(dataArray);
              let sum = 0;
              for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
              }
              const avg = sum / dataArray.length;
              setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
              animFrameRef.current = requestAnimationFrame(checkLevel);
            };
            checkLevel();
          }
        } catch (e) {
          console.warn('Audio metering unavailable:', e);
        }
      } catch (err) {
        console.warn('Could not acquire camera/mic stream in lobby:', err);
      }
    }

    setupPreview();

    return () => {
      active = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [selectedVideoDevice, selectedAudioDevice]);

  // Handle Mute Mic toggle in preview
  const toggleMic = () => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => (t.enabled = isMuted));
    }
    setIsMuted(!isMuted);
  };

  // Handle Video toggle in preview
  const toggleVideo = () => {
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach((t) => (t.enabled = isVideoOff));
    }
    setIsVideoOff(!isVideoOff);
  };

  // Socket listener for real-time lock and admit notifications (§12.3)
  useEffect(() => {
    const mId = meeting?.id || meeting?._id;
    if (!mId) return;

    const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4000';
    import('socket.io-client').then(({ io }) => {
      const socket = io(realtimeUrl, { withCredentials: true, transports: ['websocket', 'polling'] });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('room:join', { type: 'meeting', id: mId });
      });

      socket.on('meeting:lock-changed', (d: any) => {
        if (d.meetingId === mId) setIsLocked(Boolean(d.isLocked));
      });

      socket.on('meeting:admitted', (d: any) => {
        if (d.meetingId === mId && (d.userId === user?.id || !user)) {
          setIsAdmitted(true);
          setWaitingRequested(false);
        }
      });
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, [meeting?.id, meeting?._id, user?.id]);

  const handleAskToJoin = async () => {
    const mId = meeting?.id || meeting?._id;
    if (!mId) return;
    setIsRequestingAdmit(true);
    try {
      const res = await fetch(`/api/v1/meetings/${mId}/waiting-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join', name: user?.name || user?.username || 'Guest' }),
      });
      if (res.ok) {
        setWaitingRequested(true);
        onWaitingRequested?.();
        socketRef.current?.emit('meeting:waiting-request', {
          meetingId: mId,
          name: user?.name || user?.username || 'Guest',
        });
      }
    } catch {}
    setIsRequestingAdmit(false);
  };

  const handleJoinClick = () => {
    // Stop local preview tracks so meeting room can claim devices
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    onJoin({ isMuted, isVideoOff });
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[560px] h-full w-full bg-slate-950 text-slate-100 p-6 font-sans">
      <div className="w-full max-w-2xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative overflow-hidden">
        {/* Subtle decorative background glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Meetings</span>
          </button>
          <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 border border-blue-500/30 rounded-full text-blue-400 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Secure WebRTC Lobby</span>
          </div>
        </div>

        {/* Meeting Information */}
        <div className="mb-6 text-center">
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {meeting?.title || 'Klyro Meeting'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Check your audio and video before joining the room.
          </p>
        </div>

        {/* Camera Preview Box */}
        <div className="relative aspect-video w-full max-w-lg mx-auto bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center group">
          {isVideoOff ? (
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-20 h-20 rounded-full bg-blue-600/20 border border-blue-500/30 text-blue-300 flex items-center justify-center text-2xl font-bold">
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <span className="text-xs text-slate-400 font-medium">Camera is turned off</span>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          )}

          {/* User Name Tag Badge */}
          <div className="absolute bottom-3 left-3 px-3 py-1 bg-black/70 backdrop-blur-md rounded-xl text-xs font-medium text-white flex items-center gap-2">
            <span>{user?.name || 'You'}</span>
            {isMuted && <MicOff className="w-3.5 h-3.5 text-red-400" />}
          </div>

          {/* Real-time Audio Level Bar */}
          {!isMuted && (
            <div className="absolute bottom-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-black/70 backdrop-blur-md rounded-xl">
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75 rounded-full"
                  style={{ width: `${audioLevel}%` }}
                />
              </div>
            </div>
          )}

          {/* Quick Preview Action Overlays */}
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMic}
              className={`p-2.5 rounded-xl backdrop-blur-md transition shadow-md ${
                isMuted
                  ? 'bg-red-500/80 text-white hover:bg-red-600'
                  : 'bg-black/60 text-white hover:bg-black/80'
              }`}
              title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleVideo}
              className={`p-2.5 rounded-xl backdrop-blur-md transition shadow-md ${
                isVideoOff
                  ? 'bg-red-500/80 text-white hover:bg-red-600'
                  : 'bg-black/60 text-white hover:bg-black/80'
              }`}
              title={isVideoOff ? 'Turn Video On' : 'Turn Video Off'}
            >
              {isVideoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Device Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6 max-w-lg mx-auto">
          {/* Camera Selection */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-blue-400" />
              <span>Camera</span>
            </label>
            <select
              value={selectedVideoDevice}
              onChange={(e) => setSelectedVideoDevice(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {videoDevices.length === 0 ? (
                <option value="">Default System Camera</option>
              ) : (
                videoDevices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Microphone Selection */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-emerald-400" />
              <span>Microphone</span>
            </label>
            <select
              value={selectedAudioDevice}
              onChange={(e) => setSelectedAudioDevice(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {audioDevices.length === 0 ? (
                <option value="">Default System Microphone</option>
              ) : (
                audioDevices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Microphone ${i + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Join CTA & Waiting Room Handling (§12.2, §12.3) */}
        {isLocked && !isHost && !isCoHost && !isAdmitted ? (
          <div className="mt-8 flex flex-col items-center gap-3 p-5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-center max-w-lg mx-auto">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
              <Shield className="w-4 h-4 text-amber-400" />
              <span>Room is Locked by Host</span>
            </div>
            <p className="text-xs text-slate-300">
              {waitingRequested
                ? 'Knocked! Waiting for the host to admit you to the meeting...'
                : 'The host has locked this room. Ask the host for admission before entering.'}
            </p>
            <div className="flex items-center gap-3 mt-1">
              {waitingRequested ? (
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 text-amber-300 rounded-xl text-xs font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Waiting in Lobby...</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleAskToJoin}
                  disabled={isRequestingAdmit}
                  className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-md transition"
                >
                  {isRequestingAdmit ? 'Knocking...' : 'Ask Host to Join'}
                </button>
              )}
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleJoinClick}
              className="w-full sm:w-auto px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-semibold text-sm shadow-lg shadow-blue-600/30 transition transform hover:-translate-y-0.5 active:translate-y-0"
            >
              {isAdmitted ? 'Admitted! Join Meeting Now' : 'Join Meeting Now'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl font-semibold text-sm transition"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

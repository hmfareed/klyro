'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { MeetingLobby } from '@/components/meetings/MeetingLobby';
import { LiveMeetingRoom } from '@/components/meetings/LiveMeetingRoom';
import { Loader2, VideoOff, ArrowLeft, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

interface RoomData {
  meeting: any;
  isHost: boolean;
  isCoHost: boolean;
  isLocked: boolean;
  inWaitingRoom: boolean;
}

export default function MeetingRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const roomName = (params?.roomName as string) || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roomData, setRoomData] = useState<RoomData | null>(null);

  // In-call state
  const [inMeeting, setInMeeting] = useState(false);
  const [initialSettings, setInitialSettings] = useState<{
    isMuted: boolean;
    isVideoOff: boolean;
  }>({ isMuted: false, isVideoOff: false });

  // 1. Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push(`/auth/login?returnUrl=/rooms/${encodeURIComponent(roomName)}`);
    }
  }, [authLoading, user, roomName, router]);

  // 2. Fetch Meeting Room Details by roomName
  useEffect(() => {
    if (authLoading || !user || !roomName) return;

    let active = true;
    async function loadRoom() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/meetings/by-room/${encodeURIComponent(roomName)}`);
        const json = await res.json();
        if (!active) return;

        if (!res.ok) {
          setError(json.error || 'Failed to load meeting room');
          return;
        }

        setRoomData(json.data);
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Network error connecting to meeting');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadRoom();
    return () => {
      active = false;
    };
  }, [authLoading, user, roomName]);

  // Loading state
  if (authLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-400 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <p className="text-sm font-medium text-slate-300">Connecting to Klyro Meet...</p>
      </div>
    );
  }

  // Error / Not Found state
  if (error || !roomData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 px-4 text-center">
        <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-2xl flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mb-4">
            <VideoOff className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Meeting Not Found</h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            {error || 'This meeting room does not exist, has expired, or is invalid.'}
          </p>
          <Link
            href="/spaces"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Spaces</span>
          </Link>
        </div>
      </div>
    );
  }

  // Meeting Ended state
  if (roomData.meeting.status === 'ended') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 px-4 text-center">
        <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-2xl flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Meeting Has Ended</h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            The host has concluded this collaboration session. Notes and action items have been preserved.
          </p>
          <Link
            href="/spaces"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  // Live Video Room view
  if (inMeeting) {
    const meetingId = roomData.meeting._id || roomData.meeting.id;
    return (
      <div className="h-screen w-screen bg-slate-950 overflow-hidden">
        <LiveMeetingRoom
          meetingId={meetingId}
          projectId={roomData.meeting.projectId}
          initialSettings={initialSettings}
          onLeave={() => {
            setInMeeting(false);
            router.push('/spaces');
          }}
        />
      </div>
    );
  }

  // Pre-join Lobby view
  return (
    <div className="h-screen w-screen bg-slate-950 overflow-hidden">
      <MeetingLobby
        meeting={roomData.meeting}
        isLocked={roomData.isLocked}
        isHost={roomData.isHost}
        isCoHost={roomData.isCoHost}
        inWaitingRoom={roomData.inWaitingRoom}
        onJoin={(settings) => {
          setInitialSettings(settings);
          setInMeeting(true);
        }}
        onCancel={() => {
          router.push('/spaces');
        }}
      />
    </div>
  );
}

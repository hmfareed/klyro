'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Loader2, VideoOff, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function MeetingRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const meetingId = (params?.id as string) || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push(`/auth/login?returnUrl=/meetings/${encodeURIComponent(meetingId)}`);
      return;
    }

    if (authLoading || !meetingId) return;

    let active = true;
    async function resolveMeeting() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/meetings/${encodeURIComponent(meetingId)}`);
        const json = await res.json();
        if (!active) return;

        if (!res.ok) {
          setError(json.error || 'Meeting not found');
          return;
        }

        const roomName = json.data?.roomName;
        if (roomName) {
          router.replace(`/rooms/${encodeURIComponent(roomName)}`);
        } else {
          setError('Meeting does not have an assigned room token.');
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Error resolving meeting');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    resolveMeeting();
    return () => {
      active = false;
    };
  }, [authLoading, user, meetingId, router]);

  if (authLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-400 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <p className="text-sm font-medium text-slate-300">Routing to meeting room...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 px-4 text-center">
        <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-2xl flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mb-4">
            <VideoOff className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Meeting Not Found</h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">{error}</p>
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

  return null;
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Users, Building2, Check, X, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { TeamBadge } from '@/components/teams/TeamIcon';

/**
 * §21/§22 — the public join-link page.
 *  · signed in  -> Join / Request
 *  · signed out -> create an account or sign in first
 */
export default function JoinTeamPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'join' | 'request' | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const token = params?.token;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/team-join-links/${token}`);
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.error || 'This join link is not valid.');
          setPreview(null);
          return;
        }
        setPreview(json.data);
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function act(action: 'join' | 'request') {
    setBusy(action);
    setError('');
    try {
      const res = await fetch(`/api/v1/team-join-links/${token}/${action}`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not complete the request.');

      if (action === 'request') {
        setResult('requested');
        setTimeout(() => router.push('/workspace?view=Teams'), 1500);
        return;
      }
      if (json.data?.alreadyMember) {
        setResult('already');
      } else {
        setResult('joined');
        setTimeout(() => router.push(`/workspace?view=Teams&team=${json.data.teamId}`), 1200);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-sunken text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (error && !preview) {
    return (
      <Shell>
        <div className="text-center">
          <span className="inline-flex w-12 h-12 rounded-2xl bg-rose-50 items-center justify-center mb-3">
            <ShieldAlert className="w-5 h-5 text-rose-500" />
          </span>
          <h1 className="text-base font-bold text-slate-900">Link unavailable</h1>
          <p className="text-xs text-slate-500 mt-1">{error}</p>
          <Link
            href="/workspace"
            className="inline-block mt-4 px-3.5 py-2 bg-primary text-white rounded-xl text-xs font-bold"
          >
            Go to workspace
          </Link>
        </div>
      </Shell>
    );
  }

  if (preview && preview.available === false) {
    return (
      <Shell>
        <div className="text-center">
          <span className="inline-flex w-12 h-12 rounded-2xl bg-slate-100 items-center justify-center mb-3">
            <Users className="w-5 h-5 text-slate-400" />
          </span>
          <h1 className="text-base font-bold text-slate-900">Private team</h1>
          <p className="text-xs text-slate-500 mt-1">{preview.reason}</p>
        </div>
      </Shell>
    );
  }

  const team = preview?.team;
  const isRequest = preview?.mode === 'REQUEST';

  return (
    <Shell>
      <div className="text-center">
        <div className="flex justify-center mb-3">
          <TeamBadge team={team} size="lg" />
        </div>
        <h1 className="text-base font-bold text-slate-900">
          {isRequest ? 'Request to join' : 'Join'} {team?.name}
        </h1>
        {preview?.organizationName && (
          <p className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-center gap-1">
            <Building2 className="w-3 h-3" /> {preview.organizationName}
          </p>
        )}
        {team?.description && (
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">{team.description}</p>
        )}
        <p className="text-[11px] text-slate-400 mt-2">
          {preview?.memberCount ?? 0} {preview?.memberCount === 1 ? 'member' : 'members'} · you will join as{' '}
          {preview?.role}
        </p>
      </div>

      {!user ? (
        <div className="mt-5 pt-5 border-t border-line-soft text-center">
          <p className="text-xs text-slate-500 mb-3">
            Create a Klyro account or sign in to continue.
          </p>
          <div className="flex gap-2">
            <Link
              href="/auth/register"
              className="flex-1 py-2.5 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition"
            >
              Create account
            </Link>
            <Link
              href="/auth/login?redirect=/join/team/${token}"
              className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Sign in
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-5 pt-5 border-t border-line-soft">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center text-[11px] font-bold text-primary flex-shrink-0">
              {(user?.name || 'U').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] text-slate-400">You are signed in as</p>
              <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
            </div>
          </div>

          {preview?.alreadyMember ? (
            <p className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 text-center font-semibold">
              You are already a member of this team.
            </p>
          ) : result ? (
            <p
              className={`text-xs rounded-xl px-3 py-2 text-center font-semibold border ${
                result === 'requested'
                  ? 'text-amber-700 bg-amber-50 border-amber-100'
                  : 'text-emerald-700 bg-emerald-50 border-emerald-100'
              }`}
            >
              {result === 'requested'
                ? 'Request sent. A team admin will review it.'
                : result === 'already'
                  ? 'You are already a member of this team.'
                  : 'You joined the team!'}
            </p>
          ) : (
            <div className="flex gap-2">
              <Link
                href="/workspace"
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition text-center"
              >
                Cancel
              </Link>
              <button
                type="button"
                onClick={() => act(isRequest ? 'request' : 'join')}
                disabled={busy !== null}
                className="flex-1 py-2.5 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isRequest ? (
                  'Request to join'
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" /> Join team
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <p className="mt-3 text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-sunken flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-line rounded-2xl p-6">{children}</div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Building2, Users, Check, ShieldAlert, ArrowRight, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export default function AcceptOrgInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [success, setSuccess] = useState(false);

  const token = params?.token;

  useEffect(() => {
    if (!token) return;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/organizations/invitations/${token}`);
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'This invitation is invalid or has expired.');
          setPreview(null);
          return;
        }
        setPreview(json.data);
        setError('');
      } catch (err: any) {
        setError(err.message || 'Failed to load invitation.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/invitations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to accept invitation');
      }

      setSuccess(true);
      const orgId = json.data?.organizationId || preview?.organization?.id;
      if (orgId) {
        localStorage.setItem('klyro:selectedOrgId', orgId);
      }
      setTimeout(() => {
        router.push('/workspace');
      }, 1200);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAccepting(false);
    }
  };

  const handleDecline = async () => {
    setDeclining(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/organizations/invitations/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'decline' }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to decline invitation');
      }

      setDeclined(true);
      setTimeout(() => {
        router.push('/workspace');
      }, 1400);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDeclining(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-sunken">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  if (error && !preview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-sunken p-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-xl space-y-4">
          <span className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </span>
          <h1 className="text-base font-bold text-slate-900">Invitation Unavailable</h1>
          <p className="text-xs text-slate-500 leading-relaxed">{error}</p>
          <Link
            href="/workspace"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-hover transition"
          >
            Go to Workspace
          </Link>
        </div>
      </div>
    );
  }

  const orgName = preview?.organization?.name || 'an Organization';
  const role = preview?.role || 'member';
  const inviterName = preview?.invitedBy?.name || preview?.invitedBy?.username || 'A team member';

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-sunken p-4 font-sans antialiased text-slate-900">
      <div className="bg-white border border-line rounded-3xl p-8 max-w-md w-full shadow-xl space-y-6 text-center">
        {/* Organization Badge */}
        <div className="w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-2xl mx-auto shadow-md">
          {preview?.organization?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.organization.logoUrl} alt="" className="w-full h-full object-cover rounded-2xl" />
          ) : (
            (orgName || 'O').slice(0, 1).toUpperCase()
          )}
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Join {orgName}</h1>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            <strong>{inviterName}</strong> invited you to join <strong>{orgName}</strong> as a <strong>{role}</strong>.
          </p>
        </div>

        {/* Preselected teams notice (Doc 23 §8.1) */}
        {preview?.teams && preview.teams.length > 0 && (
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5 text-left space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              You will automatically join:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {preview.teams.map((t: any) => (
                <span
                  key={t.id || t._id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 shadow-sm"
                >
                  <Users className="w-3 h-3 text-primary" />
                  <span>{t.name}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-3">
            {error}
          </p>
        )}

        {success ? (
          <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
            <Check className="w-4 h-4 stroke-[3]" />
            <span>Welcome! Taking you to {orgName}…</span>
          </div>
        ) : declined || preview?.status === 'declined' ? (
          <div className="p-4 bg-slate-50 border border-slate-200 text-slate-700 rounded-2xl text-xs space-y-2.5">
            <div className="flex items-center justify-center gap-1.5 font-bold text-slate-900">
              <X className="w-4 h-4 text-slate-500 stroke-[3]" />
              <span>Invitation Declined</span>
            </div>
            <p className="text-[11px] text-slate-500">You declined the invitation to join {orgName}.</p>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1 px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold hover:bg-slate-900 transition mt-1"
            >
              Go to Workspace
            </Link>
          </div>
        ) : preview?.status === 'accepted' ? (
          <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-2xl text-xs space-y-2.5">
            <div className="flex items-center justify-center gap-1.5 font-bold text-emerald-900">
              <Check className="w-4 h-4 text-emerald-600 stroke-[3]" />
              <span>Invitation Already Accepted</span>
            </div>
            <p className="text-[11px] text-emerald-600">You are a member of {orgName}.</p>
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1 px-4 py-2 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-hover transition mt-1"
            >
              Go to Workspace
            </Link>
          </div>
        ) : user ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleAccept}
              disabled={accepting || declining}
              className="w-full py-3 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              {accepting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Joining…
                </>
              ) : (
                <>
                  Accept & Join Organization <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDecline}
              disabled={accepting || declining}
              className="w-full py-2.5 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              {declining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Declining…
                </>
              ) : (
                <>
                  <X className="w-3.5 h-3.5 text-slate-400" /> Decline Invitation
                </>
              )}
            </button>
            <p className="text-[11px] text-slate-400 pt-1">
              Signed in as <strong>{user.email || user.name}</strong>
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <Link
              href={`/auth/login?redirect=/invite/${token}`}
              className="w-full py-3 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              Sign In to Accept
            </Link>
            <p className="text-[11px] text-slate-400">
              Don&apos;t have an account?{' '}
              <Link href={`/auth/signup?redirect=/invite/${token}`} className="text-primary font-semibold hover:underline">
                Create one
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, KeyRound, ExternalLink, Loader2, Eye, EyeOff, CheckCircle2, AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

function SetPasswordCard() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/users/me/password/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Could not set password');
      setDone(true);
      setPassword('');
      setConfirm('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-3 dark:border-emerald-900 dark:bg-emerald-950/40">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
        <p className="text-[12px] text-emerald-800 dark:text-emerald-200">
          Password set. You can now sign in with email + password as well as your existing method.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-line bg-white p-3.5 space-y-3 dark:bg-surface-raised"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-primary dark:bg-blue-950/40">
          <KeyRound className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-ink-primary">
            Set a password
          </span>
          <span className="block text-[11px] text-ink-muted">
            Your account has no password yet (e.g. Google sign-in). Add one to enable email sign-in.
          </span>
        </span>
      </div>

      {error && (
        <p className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {error}
        </p>
      )}

      <div className="relative">
        <Lock className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type={show ? 'text' : 'password'}
          required
          autoComplete="new-password"
          placeholder="New password (8+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-line bg-white pl-10 pr-10 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <input
        type={show ? 'text' : 'password'}
        required
        autoComplete="new-password"
        placeholder="Confirm new password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        className="w-full rounded-xl border border-line bg-white pl-3.5 pr-3.5 py-2.5 text-[13px] text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-primary"
      />
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-50 transition"
      >
        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{saving ? 'Setting password...' : 'Set password'}</span>
      </button>
    </form>
  );
}

export default function SecuritySettingsPage() {
  const { user } = useAuth();
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/users/me/password')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) setHasPassword(Boolean(json.data.hasPassword));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-[15px] font-bold text-ink-primary">Security</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
          Your session, password, and organization-level security settings.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
        <h3 className="border-b border-line-soft px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          Session
        </h3>
        <dl className="divide-y divide-line-soft">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[12px] font-medium text-ink-muted">Signed in as</dt>
            <dd className="truncate text-[13px] font-medium text-ink-primary">
              {user?.email ?? '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-[12px] font-medium text-ink-muted">Account status</dt>
            <dd className="text-[13px] font-medium text-ink-primary">{user?.status ?? '—'}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-2">
        {hasPassword === false ? (
          <SetPasswordCard />
        ) : (
          <Link
            href="/auth/forgot-password"
            className="flex items-center gap-3 rounded-xl border border-line bg-white p-3.5 transition hover:border-line-strong dark:bg-surface-raised"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-muted dark:bg-surface-sunken">
              <KeyRound className="h-4 w-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink-primary">
                Change password
              </span>
              <span className="block text-[11px] text-ink-muted">
                We will email you a reset link.
              </span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
          </Link>
        )}

        <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-3.5 dark:bg-surface-raised">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-muted dark:bg-surface-sunken">
            <Shield className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-ink-primary">
              Two-factor authentication
            </span>
            <span className="block text-[11px] text-ink-muted">
              Add a second step when you sign in.
            </span>
          </span>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-ink-muted">
        Organization-wide controls — SSO, API keys, audit logs, and webhooks — live in each
        organization&rsquo;s admin panel, reachable from the organization switcher in the
        legacy workspace.
      </p>
    </section>
  );
}

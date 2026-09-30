'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, KeyRound, ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export default function SecuritySettingsPage() {
  const { user } = useAuth();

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

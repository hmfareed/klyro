'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Avatar } from '@/components/spaces/ui/Avatar';
import { Tag } from '@/components/spaces/ui/Badge';

export default function SettingsProfilePage() {
  const { user, refreshUser } = useAuth();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [billing, setBilling] = useState<any>(null);
  const [billingLoading, setBillingLoading] = useState(true);
  const [billingBusy, setBillingBusy] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  if (!user) return null;

  const accountType = (user as any).accountType === 'personal' ? 'personal' : 'team';

  useEffect(() => {
    let cancelled = false;
    fetch('/api/billing/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) setBilling(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBillingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const startCheckout = async (plan: 'pro' | 'team') => {
    setBillingBusy(plan);
    setBillingError(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Checkout failed');
      if (json.data?.url) window.location.href = json.data.url;
    } catch (err: any) {
      setBillingError(err.message);
    } finally {
      setBillingBusy(null);
    }
  };

  const openPortal = async () => {
    setBillingBusy('portal');
    setBillingError(null);
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Portal unavailable');
      if (json.data?.url) window.location.href = json.data.url;
    } catch (err: any) {
      setBillingError(err.message);
    } finally {
      setBillingBusy(null);
    }
  };

  const switchType = async (target: 'personal' | 'team') => {
    if (switching || target === accountType) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      const res = await fetch('/api/auth/account-type', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountType: target }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not switch account type');
      await refreshUser().catch(() => {});
      window.location.reload();
    } catch (err: any) {
      setSwitchError(err.message);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 dark:bg-surface-raised">
        <Avatar name={user.name} avatarUrl={user.avatarUrl} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-ink-primary">{user.name}</p>
          <p className="truncate text-[12px] text-ink-muted">@{user.username}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Tag tone="primary">{user.platformRole.replace(/_/g, ' ')}</Tag>
            <Tag tone={user.status === 'active' ? 'success' : 'danger'}>{user.status}</Tag>
            {user.onboardingCompleted ? null : <Tag tone="warning">Onboarding incomplete</Tag>}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-white dark:bg-surface-raised">
        <h2 className="border-b border-line-soft px-4 py-3 text-[13px] font-bold text-ink-primary">
          Account
        </h2>
        <dl className="divide-y divide-line-soft">
          {[
            { label: 'Email', value: user.email },
            { label: 'Username', value: `@${user.username}` },
            { label: 'Platform role', value: user.platformRole.replace(/_/g, ' ') },
            { label: 'Status', value: user.status },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <dt className="text-[12px] font-medium text-ink-muted">{row.label}</dt>
              <dd className="truncate text-[13px] font-medium text-ink-primary">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="text-[11px] leading-relaxed text-ink-muted">
        Editing your display name, avatar, bio, and specializations happens on your profile
        page.
      </p>

      <div className="rounded-xl border border-line bg-white dark:bg-surface-raised">
        <h2 className="border-b border-line-soft px-4 py-3 text-[13px] font-bold text-ink-primary">
          Account type
        </h2>
        <div className="px-4 py-3 space-y-2">
          <p className="text-[12px] text-ink-muted leading-relaxed">
            {accountType === 'personal'
              ? 'Personal account — your own spaces, up to 2 invited mates per the personal cap, no organizations.'
              : 'Team account — create and join organizations with unlimited invites.'}
          </p>
          {switchError && <p className="text-[11px] text-rose-600">{switchError}</p>}
          {accountType === 'personal' ? (
            <button
              type="button"
              onClick={() => switchType('team')}
              disabled={switching}
              className="px-4 py-2 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
            >
              {switching ? 'Switching…' : 'Switch to a team account'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchType('personal')}
              disabled={switching}
              title="Available once you leave all organizations"
              className="px-4 py-2 border border-line rounded-xl text-xs font-bold text-ink-primary hover:bg-surface-hover disabled:opacity-50 transition"
            >
              {switching ? 'Switching…' : 'Switch to a personal account'}
            </button>
          )}
        </div>
      </div>
      <div className="rounded-xl border border-line bg-white dark:bg-surface-raised">
        <h2 className="border-b border-line-soft px-4 py-3 text-[13px] font-bold text-ink-primary">
          Plan & billing
        </h2>
        <div className="px-4 py-3 space-y-2">
          {billingLoading ? (
            <p className="text-[12px] text-ink-muted">Loading plan…</p>
          ) : (
            <>
              <p className="text-[12px] text-ink-muted leading-relaxed">
                Current plan:{' '}
                <strong className="text-ink-primary capitalize">{billing?.plan || 'free'}</strong>
                {billing?.inviteLimit != null && (
                  <> · {billing?.inviteesUsed ?? 0} of {billing.inviteLimit} mates used</>
                )}
                {billing?.status && billing.status !== 'active' && (
                  <> · billing {String(billing.status).replace(/_/g, ' ')}</>
                )}
              </p>
              {billingError && <p className="text-[11px] text-rose-600">{billingError}</p>}
              {(billing?.plan || 'free') === 'free' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => startCheckout('pro')}
                    disabled={billingBusy !== null}
                    className="px-4 py-2 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white rounded-xl text-xs font-bold transition"
                  >
                    {billingBusy === 'pro' ? 'Redirecting…' : 'Upgrade to Pro — unlimited mates'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startCheckout('team')}
                    disabled={billingBusy !== null}
                    className="px-4 py-2 border border-line rounded-xl text-xs font-bold text-ink-primary hover:bg-surface-hover disabled:opacity-50 transition"
                  >
                    {billingBusy === 'team' ? 'Redirecting…' : 'Upgrade to Team'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openPortal}
                  disabled={billingBusy !== null}
                  className="px-4 py-2 border border-line rounded-xl text-xs font-bold text-ink-primary hover:bg-surface-hover disabled:opacity-50 transition"
                >
                  {billingBusy === 'portal' ? 'Opening…' : 'Manage billing'}
                </button>
              )}
              {!billing?.billingConnected && (
                <p className="text-[11px] text-ink-muted">
                  Billing checkout activates once STRIPE_SECRET_KEY and price IDs are configured.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

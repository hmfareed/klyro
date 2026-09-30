'use client';

import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { Avatar } from '@/components/spaces/ui/Avatar';
import { Tag } from '@/components/spaces/ui/Badge';

export default function SettingsProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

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
    </section>
  );
}

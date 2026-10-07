'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User, Palette, Keyboard, Bell, Shield, Webhook } from 'lucide-react';
import { ShellRouteLayout } from '@/components/spaces/shell/ShellRouteLayout';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { label: 'Profile', href: '/settings', Icon: User },
  { label: 'Appearance', href: '/settings/appearance', Icon: Palette },
  { label: 'Keyboard shortcuts', href: '/settings/shortcuts', Icon: Keyboard },
  { label: 'Notifications', href: '/settings/notifications', Icon: Bell },
  { label: 'Integrations', href: '/settings/integrations', Icon: Webhook },
  { label: 'Security', href: '/settings/security', Icon: Shield },
];

/**
 * Account settings. Wrapped in the same shell as Spaces so the sidebar and top
 * bar stay available. Space-level settings live in the space's Settings tab (§17).
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShellRouteLayout>
      <SettingsNav>{children}</SettingsNav>
    </ShellRouteLayout>
  );
}

function SettingsNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-b border-line-soft px-6 py-5">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-xl font-bold tracking-tight text-ink-primary">Settings</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Account settings for {user?.name ?? 'your account'}. To configure a specific
            space, open it and use its Settings tab.
          </p>
        </div>
      </div>

      <div className="flex-1 px-6 py-5">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 md:flex-row">
          <nav aria-label="Settings sections" className="md:w-52 md:shrink-0">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="flex w-full items-center justify-between rounded-lg border border-line px-3 py-2 text-[13px] font-semibold text-ink-primary md:hidden"
            >
              {SECTIONS.find((s) => pathname === s.href)?.label ?? 'Settings'}
              <span aria-hidden>{open ? '−' : '+'}</span>
            </button>
            <ul className={cn('mt-2 space-y-0.5 md:mt-0', open ? 'block' : 'hidden md:block')}>
              {SECTIONS.map((section) => {
                const active = pathname === section.href;
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition',
                        active
                          ? 'bg-primary-soft text-primary'
                          : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary',
                      )}
                    >
                      <section.Icon className="h-4 w-4 shrink-0" aria-hidden />
                      {section.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}

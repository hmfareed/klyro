'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Menu as MenuIcon, LogOut, Settings as SettingsIcon, Keyboard, User as UserIcon, Monitor, Star, Sparkles } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { NotificationBell } from './NotificationPanel';
import { CommandSearch } from './CommandSearch';
import { BookmarksDrawer } from '@/components/bookmarks/BookmarksDrawer';
import { Menu, MenuItem, MenuSeparator } from '../ui/Menu';
import { Avatar } from '../ui/Avatar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

/** Revamp §3.1 — the logo sits top-left in the top bar and returns you home. */
function Brand() {
  return (
    <Link
      href="/spaces"
      className="flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label="Klyro — go to Home"
    >
      <Logo size="sm" showTagline={false} />
    </Link>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  if (!user) return null;

  return (
    <Menu
      width="w-56"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
        >
          <Avatar name={user.name} avatarUrl={user.avatarUrl} size="md" />
          <span className="hidden max-w-[120px] truncate text-[13px] font-semibold text-ink-primary sm:block">
            {user.name}
          </span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="px-2.5 py-2">
            <p className="truncate text-[13px] font-bold text-ink-primary">{user.name}</p>
            <p className="truncate text-[11px] text-ink-muted">{user.email}</p>
          </div>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              router.push(`/u/${user.username}`);
            }}
          >
            <UserIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Profile
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              router.push('/settings');
            }}
          >
            <SettingsIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Account settings
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              router.push('/settings/appearance');
            }}
          >
            <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Appearance
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              router.push('/settings/shortcuts');
            }}
          >
            <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Keyboard shortcuts
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            danger
            onClick={() => {
              close();
              void logout();
            }}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Sign out
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

/** Revamp §3.4 — deliberately lightweight. */
function HelpMenu() {
  return (
    <Menu
      width="w-56"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label="Help and support"
          className="rounded-lg p-2 text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
        >
          <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-current text-[11px] font-bold leading-none">
            ?
          </span>
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              close();
              window.open('/settings/shortcuts', '_self');
            }}
          >
            <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Keyboard shortcuts
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              window.open('mailto:support@klyro.app', '_self');
            }}
          >
            Contact support
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

/**
 * Revamp §2 / §3 — global top bar: brand, centered search, notifications, help,
 * profile. Search is a real trigger for the Ctrl/Cmd+K overlay.
 */
export function TopBar({
  onToggleSidebar,
  workspaceId,
  onOpenAiCopilot,
}: {
  onToggleSidebar: () => void;
  workspaceId?: string | null;
  onOpenAiCopilot?: () => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((v) => !v);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setBookmarksOpen((v) => !v);
      }
    };
    const onOpenBookmarks = () => setBookmarksOpen(true);

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('klyro:open-bookmarks', onOpenBookmarks);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('klyro:open-bookmarks', onOpenBookmarks);
    };
  }, []);

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  const handleOpenAi = () => {
    if (onOpenAiCopilot) {
      onOpenAiCopilot();
    } else {
      window.dispatchEvent(new CustomEvent('klyro:open-ai-assistant'));
    }
  };

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white px-4 dark:bg-surface-raised">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          className="rounded-lg p-2 text-ink-secondary transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden dark:hover:bg-surface-hover"
        >
          <MenuIcon className="h-5 w-5" aria-hidden />
        </button>

        <div className="w-auto shrink-0 lg:w-[248px]">
          <Brand />
        </div>

        <div className="flex flex-1 justify-center px-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 w-full max-w-[560px] items-center gap-2.5 rounded-lg border border-line bg-background-soft px-3 text-left transition hover:border-line-strong hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-sunken dark:hover:bg-surface-hover"
          >
            <svg
              className="h-4 w-4 shrink-0 text-ink-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <span className="flex-1 truncate text-[13px] text-ink-muted">
              Search spaces, projects, or people…
            </span>
            <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted sm:block">
              {isMac ? '⌘' : 'Ctrl'} K
            </kbd>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Mako AI Copilot Quick Trigger */}
          <button
            type="button"
            onClick={handleOpenAi}
            aria-label="Open Mako AI Copilot"
            title={`Mako AI Copilot (${isMac ? '⌘' : 'Ctrl'}+J)`}
            className="flex items-center gap-1.5 h-8.5 px-2.5 rounded-lg border border-purple-200 dark:border-purple-900/60 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-blue-50/50 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-blue-950/30 text-purple-700 dark:text-purple-300 text-xs font-semibold hover:border-purple-400 dark:hover:border-purple-600 hover:shadow-xs transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
            <span className="hidden sm:inline font-medium">Ask Mako</span>
            <kbd className="hidden md:inline rounded bg-white/70 dark:bg-black/30 px-1 py-0.5 text-[10px] font-mono text-purple-600 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60">
              {isMac ? '⌘' : 'Ctrl'}J
            </kbd>
          </button>

          <HelpMenu />
          <button
            type="button"
            onClick={() => setBookmarksOpen(true)}
            aria-label="Saved items"
            title={`Saved items (${isMac ? '⌘' : 'Ctrl'}+B)`}
            className="rounded-lg p-2 text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
          >
            <Star className="h-5 w-5" />
          </button>
          <NotificationBell />
          <ThemeToggle />
          <ProfileMenu />
        </div>
      </header>

      {searchOpen ? (
        <CommandSearch
          open
          onClose={() => setSearchOpen(false)}
          workspaceId={workspaceId}
          onOpenAiAssistant={() => {
            setSearchOpen(false);
            handleOpenAi();
          }}
        />
      ) : null}

      <BookmarksDrawer
        isOpen={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        workspaceId={workspaceId}
      />
    </>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  LayoutGrid,
  FolderKanban,
  Flag,
  GitBranch,
  Users,
  Sparkles,
  Settings as SettingsIcon,
  Plus,
  MoreHorizontal,
  Star,
  Archive,
  Copy,
  Pencil,
} from 'lucide-react';
import { useSpaces, sortSpaces } from '../lib/SpacesContext';
import { SpaceIcon } from '../ui/SpaceIcon';
import { MenuItem, MenuSeparator } from '../ui/Menu';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/States';
import { primaryNav, type Space } from '../lib/space';

const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  spaces: LayoutGrid,
  projects: FolderKanban,
  bookmarks: Star,
  milestones: Flag,
  roadmaps: GitBranch,
  people: Users,
  ai: Sparkles,
  settings: SettingsIcon,
};

const RECENT_LIMIT = 8;

function NavRow({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  if (href === '#saved') {
    return (
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          window.dispatchEvent(new CustomEvent('klyro:open-bookmarks'));
        }}
        title={collapsed ? label : undefined}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <Icon className="h-[18px] w-[18px] shrink-0 text-amber-500" />
        {!collapsed ? <span className="truncate">{label}</span> : null}
        {collapsed ? <span className="sr-only">{label}</span> : null}
      </button>
    );
  }

  if (href === '#ai') {
    return (
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          window.dispatchEvent(new CustomEvent('klyro:open-ai-assistant'));
        }}
        title={collapsed ? label : undefined}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <Icon className="h-[18px] w-[18px] shrink-0 text-purple-600 dark:text-purple-400" />
        {!collapsed ? <span className="truncate">{label}</span> : null}
        {collapsed ? <span className="sr-only">{label}</span> : null}
      </button>
    );
  }

  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition ${
        active
          ? 'bg-primary-soft text-primary'
          : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover'
      } ${collapsed ? 'justify-center' : ''}`}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      {!collapsed ? <span className="truncate">{label}</span> : null}
      {collapsed ? <span className="sr-only">{label}</span> : null}
    </Link>
  );
}

function SpaceRow({
  space,
  active,
  collapsed,
  onOpenMenu,
}: {
  space: Space;
  active: boolean;
  collapsed: boolean;
  onOpenMenu: (space: Space) => void;
}) {
  return (
    <div className="group relative flex items-center">
      <Link
        href={`/spaces/${space.id}`}
        title={collapsed ? space.name : undefined}
        aria-current={active ? 'page' : undefined}
        className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 pl-1.5 pr-8 text-[13px] transition ${
          active
            ? 'bg-primary-soft font-semibold text-primary'
            : 'font-medium text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover'
        }`}
      >
        <SpaceIcon space={space} size="sm" />
        {!collapsed ? <span className="truncate">{space.name}</span> : null}
        {!collapsed ? <span className="sr-only">{space.name}</span> : null}
      </Link>

      {!collapsed ? (
        <button
          type="button"
          onClick={() => onOpenMenu(space)}
          aria-label={`Actions for ${space.name}`}
          className="absolute right-1 rounded-md p-1 text-ink-muted opacity-0 transition hover:bg-slate-200 hover:text-ink-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 dark:hover:bg-surface-hover"
        >
          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Revamp §4 — primary navigation plus "Your Spaces". The selected space gets a
 * subtle highlight; clicking a space loads its workspace immediately. Supports a
 * collapsed mode for narrower desktops (§4.1).
 */
export function Sidebar({
  collapsed,
  onCollapsedChange,
  onCreateSpace,
  mobile,
  onNavigate,
}: {
  collapsed: boolean;
  onCollapsedChange: (next: boolean) => void;
  onCreateSpace: () => void;
  /** True when rendered inside the mobile drawer, where collapse is meaningless. */
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { spaces, loading } = useSpaces();
  const [menuSpace, setMenuSpace] = useState<Space | null>(null);

  const sorted = useMemo(() => sortSpaces(spaces), [spaces]);
  const visible = useMemo(
    () => sorted.slice(0, collapsed ? 6 : RECENT_LIMIT),
    [sorted, collapsed],
  );
  const overflow = sorted.length - visible.length;

  const activeSpaceId = React.useMemo(() => {
    const match = /^\/spaces\/([^/]+)/.exec(pathname);
    return match?.[1] ?? null;
  }, [pathname]);

  const isActive = (href: string) =>
    href === '/spaces' ? pathname === '/spaces' : pathname.startsWith(href);

  return (
    <div className="flex h-full flex-col bg-white dark:bg-surface-raised">
      <nav
        aria-label="Primary"
        className="shrink-0 space-y-0.5 px-3 pt-3"
      >
        {primaryNav.map((item) => {
          const Icon = NAV_ICONS[item.key]!;
          const active =
            item.key === 'home' || item.key === 'spaces'
              ? pathname === '/spaces' || pathname === '/'
              : isActive(item.href);
          return (
            <NavRow
              key={item.key}
              href={item.href}
              label={item.label}
              icon={Icon}
              active={active}
              collapsed={collapsed && !mobile}
              onNavigate={onNavigate}
            />
          );
        })}
      </nav>

      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between px-3 pb-1.5">
          {!collapsed || mobile ? (
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Your Spaces
            </h2>
          ) : null}
          <button
            type="button"
            onClick={onCreateSpace}
            aria-label="Create space"
            title="Create space"
            className="rounded-md p-1 text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
          {loading && sorted.length === 0 ? (
            <div className="space-y-1.5 px-1.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <Skeleton className="h-7 w-7 rounded-lg" />
                  <Skeleton className="h-3 flex-1" />
                </div>
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <div className="px-1.5 py-3">
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Spaces are separate workspaces for a project, team, or initiative.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={onCreateSpace}
                className="mt-2.5 w-full"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Create space
              </Button>
            </div>
          ) : (
            <>
              {visible.map((space) => (
                <SpaceRow
                  key={space.id}
                  space={space}
                  active={activeSpaceId === String(space.id)}
                  collapsed={collapsed && !mobile}
                  onOpenMenu={setMenuSpace}
                />
              ))}
              {overflow > 0 && !collapsed ? (
                <Link
                  href="/spaces"
                  onClick={onNavigate}
                  className="block rounded-lg px-2.5 py-1.5 pl-9 text-[12px] font-semibold text-ink-muted transition hover:text-primary"
                >
                  {overflow} more space{overflow === 1 ? '' : 's'}
                </Link>
              ) : null}
            </>
          )}
        </div>
      </div>

      {!mobile ? (
        <div className="shrink-0 border-t border-line-soft px-3 py-2">
          <button
            type="button"
            onClick={() => onCollapsedChange(!collapsed)}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            className="flex w-full items-center justify-center rounded-lg py-1.5 text-[11px] font-semibold text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
          >
            {collapsed ? '»' : '«  Collapse'}
          </button>
        </div>
      ) : null}

      {/* Revamp §4.2 — per-space context menu, permission-gated upstream. */}
      {menuSpace ? (
        <>
          <div
            className="fixed inset-0 z-[80]"
            onClick={() => setMenuSpace(null)}
            aria-hidden
          />
          <div
            role="menu"
            aria-label={`${menuSpace.name} actions`}
            className="fixed bottom-16 left-3 z-[85] w-56 overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lg dark:bg-surface-raised"
          >
            <p className="truncate px-2.5 pb-1 pt-2 text-[11px] font-bold text-ink-primary">
              {menuSpace.name}
            </p>
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}`);
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Open space
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}/list`);
              }}
            >
              <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden />
              View work items
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}/members`);
              }}
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Members
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}/settings`);
              }}
            >
              <SettingsIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Space settings
            </MenuItem>
            <MenuItem
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}/settings`);
              }}
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Rename space
            </MenuItem>
            <MenuItem disabled>
              <Star className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Add to favourites
            </MenuItem>
            <MenuItem disabled>
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Duplicate space
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              disabled
              onClick={() => {
                setMenuSpace(null);
                router.push(`/spaces/${menuSpace.id}/settings`);
              }}
            >
              <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Archive space
            </MenuItem>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Revamp §23 — mobile uses a drawer instead of a permanent rail. */
export function MobileSidebarDrawer({
  open,
  onClose,
  onCreateSpace,
}: {
  open: boolean;
  onClose: () => void;
  onCreateSpace: () => void;
}) {
  if (!open) return null;
  return (
    <>
      <div
        className="fixed inset-0 z-[80] bg-overlay/40 lg:hidden"
        onClick={onClose}
        aria-hidden
      />
      <div className="fixed inset-y-0 left-0 z-[85] w-[268px] border-r border-line shadow-lg lg:hidden">
        <Sidebar
          collapsed={false}
          onCollapsedChange={() => {}}
          onCreateSpace={onCreateSpace}
          mobile
          onNavigate={onClose}
        />
      </div>
    </>
  );
}

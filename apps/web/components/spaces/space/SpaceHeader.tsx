'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Settings as SettingsIcon,
  Users,
  UserPlus,
  Pencil,
  Archive,
  Trash2,
  Copy,
  Share2,
  ExternalLink,
  Check,
  Bookmark,
  LayoutTemplate,
  ImagePlus,
  Layers,
} from 'lucide-react';
import { Menu, MenuItem, MenuSeparator, MenuLabel } from '../ui/Menu';
import { Button } from '../ui/Button';
import { SpaceIcon } from '../ui/SpaceIcon';
import { Tag } from '../ui/Badge';
import { SpaceTabs } from './SpaceTabs';
import { SpaceInviteDialog } from './SpaceInviteDialog';
import {
  SpaceBackgroundPicker,
  readSpaceBackground,
} from './SpaceBackgroundPicker';
import { CreateWorkItemDialog } from '../dialogs/CreateWorkItemDialog';
import { ConfirmDialog } from '../dialogs/ConfirmDialog';
import { apiFetch } from '../lib/api';
import { useBookmarks } from '../lib/BookmarksContext';
import { tabHref, WORK_ITEM_TYPES, type Space, type WorkItem } from '../lib/space';
import { cn } from '@/lib/utils';

const VISIBILITY_LABEL: Record<string, string> = {
  private: 'Private',
  workspace: 'Workspace',
  public: 'Public',
  organization: 'Organization',
};

/**
 * Bookmarks that predate the shared store. The header used to keep its own
 * per-browser localStorage flag; migrating it into the bookmark collection is
 * what makes the space header and the sidebar Bookmarks section agree.
 */
const LEGACY_STAR_KEY_PREFIX = 'klyro:space-starred:';

function readLegacyStar(spaceId: string): boolean {
  try {
    return window.localStorage.getItem(LEGACY_STAR_KEY_PREFIX + spaceId) === '1';
  } catch {
    return false;
  }
}

function clearLegacyStar(spaceId: string) {
  try {
    window.localStorage.removeItem(LEGACY_STAR_KEY_PREFIX + spaceId);
  } catch {
    /* storage unavailable */
  }
}

/**
 * Revamp §6 / §7 — space identity first (icon, name, description, badge), then
 * the horizontal section navigation immediately underneath. Deliberately
 * compact: no oversized hero banner. Create + overflow live top-right (§8, §9).
 *
 * Jira parity: a ••• control sits right next to the space name (plus a people
 * shortcut). It opens Add to starred / Add people (email, name or username) /
 * Save as template / Set space background (solids + gradients) / Space
 * settings — matching the reference screenshots.
 */
export function SpaceHeader({
  space,
  activeTab,
}: {
  space: Space;
  activeTab: string;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [createType, setCreateType] = useState('task');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<string | null>(null);

  // Title-row space menu (Jira-style) + invite + background + starred.
  const [titleMenuOpen, setTitleMenuOpen] = useState(false);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [background, setBackground] = useState<string | null>(null);
  const titleMenuRef = useRef<HTMLDivElement>(null);

  // Space stars now live in the shared bookmark store so the header, the
  // sidebar section, and the drawer all agree.
  const { isBookmarked, toggle: toggleBookmark } = useBookmarks();
  const starred = isBookmarked('project', String(space.id));

  // One-way migration: a space starred under the old localStorage key gets
  // bookmarked for real the first time this space is opened.
  useEffect(() => {
    if (starred || !space.workspaceId) return;
    if (!readLegacyStar(space.id)) return;
    clearLegacyStar(space.id);
    toggleBookmark({
      workspaceId: String(space.workspaceId),
      resourceType: 'project',
      resourceId: String(space.id),
      title: space.name,
      subtitle: space.key ? `Space ${space.key}` : undefined,
      url: `/spaces/${space.id}`,
    }).catch(() => {
      /* the store rolls the optimistic update back on its own */
    });
  }, [space.id, space.name, space.key, space.workspaceId, starred, toggleBookmark]);

  useEffect(() => {
    setBackground(readSpaceBackground(space.id));
    setTitleMenuOpen(false);
    setBgPickerOpen(false);
  }, [space.id]);

  useEffect(() => {
    if (!titleMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!titleMenuRef.current?.contains(e.target as Node)) {
        setTitleMenuOpen(false);
        setBgPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTitleMenuOpen(false);
        setBgPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [titleMenuOpen]);

  const toggleStar = () => {
    if (!space.workspaceId) return;
    clearLegacyStar(space.id);
    toggleBookmark({
      workspaceId: String(space.workspaceId),
      resourceType: 'project',
      resourceId: String(space.id),
      title: space.name,
      subtitle: space.key ? `Space ${space.key}` : undefined,
      url: `/spaces/${space.id}`,
    })
      .then(() => {
        setFlash('Bookmarks updated');
        window.setTimeout(() => setFlash(null), 2600);
      })
      .catch(() => {
        setError('Could not update bookmarks.');
      });
    setTitleMenuOpen(false);
    setBgPickerOpen(false);
  };

  const visibility = space.visibility ?? 'workspace';
  const description = space.description?.trim();

  const patch = async (body: Record<string, unknown>, successMessage: string) => {
    setBusy(true);
    setError('');
    try {
      const updated = await apiFetch<Space>(`/api/v1/projects/${space.id}`, {
        method: 'PATCH',
        body,
      });
      setFlash(successMessage);
      window.setTimeout(() => setFlash(null), 2600);
      router.refresh();
      return updated;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the space.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleCreated = (item: WorkItem) => {
    setCreateOpen(false);
    // §8 — the new item appears immediately in the active view.
    router.push(`${tabHref(space.id, activeTab)}${tabHref(space.id, activeTab).includes('?') ? '&' : '?'}focus=${item.id}`);
    router.refresh();
  };

  return (
    <div
      className="shrink-0 border-b border-line bg-white dark:bg-surface-raised"
      style={background ? { background } : undefined}
    >
      <div className="flex items-start gap-3 px-5 pb-3 pt-4">
        <SpaceIcon space={space} size="lg" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[19px] font-bold leading-tight tracking-tight text-ink-primary">
              {space.name}
            </h1>
            {starred ? (
              <Bookmark className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" aria-label="Bookmarked" />
            ) : null}
            {space.key ? (
              <span className="rounded-md border border-line bg-background-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                {space.key}
              </span>
            ) : null}
            <Tag
              tone={
                visibility === 'private'
                  ? 'warning'
                  : visibility === 'public'
                    ? 'success'
                    : 'neutral'
              }
            >
              {VISIBILITY_LABEL[visibility] ?? visibility}
            </Tag>
            {space.status && space.status !== 'active' ? (
              <Tag tone={space.status === 'archived' ? 'neutral' : 'primary'}>
                {space.status}
              </Tag>
            ) : null}

            {/* People shortcut + title-row ••• (Jira parity). */}
            <span className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                aria-label="Add people to this space"
                title="Add people"
                className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
              >
                <Users className="h-4 w-4" aria-hidden />
              </button>
              <div ref={titleMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setTitleMenuOpen((v) => !v);
                    setBgPickerOpen(false);
                  }}
                  aria-label="Space options"
                  aria-haspopup="menu"
                  aria-expanded={titleMenuOpen}
                  title="Space options"
                  className={cn(
                    'rounded-lg p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    titleMenuOpen
                      ? 'bg-slate-100 text-ink-primary dark:bg-surface-hover'
                      : 'text-ink-muted hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover',
                  )}
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden />
                </button>

                {titleMenuOpen ? (
                  <div
                    role="menu"
                    aria-label="Space options"
                    className="absolute left-0 top-full z-50 mt-1.5 w-60 overflow-visible rounded-xl border border-line bg-white p-1 shadow-lg dark:bg-surface-raised"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={toggleStar}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                    >
                      <Bookmark
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          starred && 'fill-amber-400 text-amber-400',
                        )}
                        aria-hidden
                      />
                      {starred ? 'Remove from bookmarks' : 'Add to bookmarks'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTitleMenuOpen(false);
                        setBgPickerOpen(false);
                        setInviteOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                    >
                      <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Add people
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTitleMenuOpen(false);
                        setBgPickerOpen(false);
                        setFlash('Saving as a template is an Enterprise feature');
                        window.setTimeout(() => setFlash(null), 2600);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                    >
                      <LayoutTemplate className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="flex-1">Save as template</span>
                      <span className="rounded-md bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                        Enterprise
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      aria-haspopup="dialog"
                      aria-expanded={bgPickerOpen}
                      onClick={() => setBgPickerOpen((v) => !v)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition',
                        bgPickerOpen
                          ? 'bg-primary-soft text-primary'
                          : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover',
                      )}
                    >
                      <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="flex-1">Set space background</span>
                      <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden />
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTitleMenuOpen(false);
                        setBgPickerOpen(false);
                        router.push(`${tabHref(space.id, 'settings')}#general`);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                    >
                      <SettingsIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Space settings
                    </button>

                    <div className="my-1 h-px bg-line-soft" role="separator" />
                    <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300">
                        <Layers className="h-3.5 w-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-bold text-ink-primary">
                          Software space
                        </span>
                        <span className="block truncate text-[11px] text-ink-muted">
                          Company-managed
                        </span>
                      </span>
                    </div>

                    {/* Background flyout — anchored to the right of the menu. */}
                    {bgPickerOpen ? (
                      <div className="absolute left-full top-0 z-50 ml-2">
                        <SpaceBackgroundPicker
                          spaceId={space.id}
                          value={background}
                          onChange={setBackground}
                          onClose={() => setBgPickerOpen(false)}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </span>
          </div>
          {description ? (
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">
              {description}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => router.push(`${tabHref(space.id, 'settings')}`)}
              className="mt-1 text-[13px] text-ink-muted underline-offset-2 transition hover:text-primary hover:underline"
            >
              Add a description
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {flash ? (
            <span className="hidden items-center gap-1 text-[11px] font-semibold text-success sm:inline-flex">
              <Check className="h-3.5 w-3.5" aria-hidden />
              {flash}
            </span>
          ) : null}

          {/* Revamp §8 — Create lives in the space header. */}
          <Menu
            width="w-48"
            trigger={(props) => (
              <Button variant="primary" {...props} className="pr-2.5">
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Create
                <ChevronDown className="h-3 w-3 opacity-80" aria-hidden />
              </Button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>Create work item</MenuLabel>
                {WORK_ITEM_TYPES.map((t) => (
                  <MenuItem
                    key={t.key}
                    onClick={() => {
                      close();
                      setCreateType(t.key);
                      setCreateOpen(true);
                    }}
                  >
                    {t.label}
                  </MenuItem>
                ))}
                <MenuSeparator />
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(`${tabHref(space.id, 'settings')}#templates`);
                  }}
                >
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Milestone
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(`${tabHref(space.id, 'files')}`);
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Document
                </MenuItem>
              </>
            )}
          </Menu>

          {/* Revamp §9 — space overflow. */}
          <Menu
            width="w-56"
            trigger={(props) => (
              <Button
                variant="secondary"
                {...props}
                aria-label="Space actions"
                className="px-2"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden />
              </Button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(tabHref(space.id, ''));
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Open space
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close();
                    setInviteOpen(true);
                  }}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Invite members
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(`${tabHref(space.id, 'settings')}#general`);
                  }}
                >
                  <SettingsIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Space settings
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(`${tabHref(space.id, 'settings')}#general`);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Rename space
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    close();
                    router.push(`${tabHref(space.id, 'settings')}#general`);
                  }}
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Change icon & visibility
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  onClick={() => {
                    close();
                    setConfirmArchive(true);
                  }}
                >
                  <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Archive space
                </MenuItem>
                <MenuItem
                  danger
                  disabled={busy}
                  onClick={() => {
                    close();
                    setConfirmDelete(true);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Delete space
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
      </div>

      {error ? (
        <p className="mx-5 mb-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
          {error}
        </p>
      ) : null}

      <SpaceTabs spaceId={space.id} activeTab={activeTab} space={space} />

      {inviteOpen ? (
        <SpaceInviteDialog
          open
          spaceId={space.id}
          spaceName={space.name}
          onClose={() => setInviteOpen(false)}
          onInvited={() => router.refresh()}
        />
      ) : null}

      {createOpen ? (
        <CreateWorkItemDialog
          spaceId={space.id}
          open
          defaultType={createType}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {confirmArchive ? (
        <ConfirmDialog
          open
          title="Archive this space?"
          body={
            <>
              Archiving <strong className="text-ink-primary">{space.name}</strong> hides it from
              your space list. Its work items and files are kept and can be restored at any
              time.
            </>
          }
          confirmLabel="Archive space"
          dismissible={!busy}
          onCancel={() => setConfirmArchive(false)}
          onConfirm={async () => {
            const ok = await patch({ status: 'archived' }, 'Space archived');
            if (ok) {
              setConfirmArchive(false);
              router.push('/spaces');
            } else {
              throw new Error(error);
            }
          }}
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          open
          title="Delete this space?"
          confirmPhrase={`DELETE ${space.name?.toUpperCase() ?? ''}`}
          confirmLabel="Delete permanently"
          dismissible={!busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setBusy(true);
            setError('');
            try {
              await apiFetch(`/api/v1/projects/${space.id}`, { method: 'DELETE' });
              setConfirmDelete(false);
              router.push('/spaces');
            } catch (err) {
              const message =
                err instanceof Error ? err.message : 'Could not delete the space.';
              setError(message);
              setBusy(false);
              throw new Error(message);
            }
          }}
          body={
            <>
              This permanently deletes <strong className="text-ink-primary">{space.name}</strong>{' '}
              and all of its work items, files, and comments. This cannot be undone.
            </>
          }
        />
      ) : null}
    </div>
  );
}

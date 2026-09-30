'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ChevronDown,
  MoreHorizontal,
  Settings as SettingsIcon,
  Users,
  Pencil,
  Archive,
  Trash2,
  Copy,
  Share2,
  ExternalLink,
  Check,
} from 'lucide-react';
import { Menu, MenuItem, MenuSeparator, MenuLabel } from '../ui/Menu';
import { Button } from '../ui/Button';
import { SpaceIcon } from '../ui/SpaceIcon';
import { Tag } from '../ui/Badge';
import { SpaceTabs } from './SpaceTabs';
import { CreateWorkItemDialog } from '../dialogs/CreateWorkItemDialog';
import { ConfirmDialog } from '../dialogs/ConfirmDialog';
import { apiFetch } from '../lib/api';
import { tabHref, WORK_ITEM_TYPES, type Space, type WorkItem } from '../lib/space';

const VISIBILITY_LABEL: Record<string, string> = {
  private: 'Private',
  workspace: 'Workspace',
  public: 'Public',
  organization: 'Organization',
};

/**
 * Revamp §6 / §7 — space identity first (icon, name, description, badge), then
 * the horizontal section navigation immediately underneath. Deliberately
 * compact: no oversized hero banner. Create + overflow live top-right (§8, §9).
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
    <div className="shrink-0 border-b border-line bg-white dark:bg-surface-raised">
      <div className="flex items-start gap-3 px-5 pb-3 pt-4">
        <SpaceIcon space={space} size="lg" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-[19px] font-bold leading-tight tracking-tight text-ink-primary">
              {space.name}
            </h1>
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
                    router.push(tabHref(space.id, 'members'));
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

      <SpaceTabs spaceId={space.id} activeTab={activeTab} />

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

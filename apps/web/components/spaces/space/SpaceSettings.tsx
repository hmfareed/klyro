'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Trash2, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Input';
import {
  DEFAULT_SPACE_COLOR,
  SPACE_COLORS,
  SPACE_ICON_KEYS,
  SpaceGlyph,
  SpaceIcon,
} from '../ui/SpaceIcon';
import { ConfirmDialog } from '../dialogs/ConfirmDialog';
import { apiFetch } from '../lib/api';
import {
  SPACE_STATUS,
  SPACE_VISIBILITY,
  tabHref,
  WORK_ITEM_TYPES,
  type Space,
} from '../lib/space';
import { CustomFieldsManagerModal } from '@/components/workspace/custom-fields/CustomFieldsManagerModal';
import { SlackIntegrationCard } from '@/components/integrations/SlackIntegrationCard';

type Section = 'general' | 'types' | 'custom-fields' | 'sharing' | 'integrations' | 'danger';

const SECTIONS: { key: Section; label: string }[] = [
  { key: 'general', label: 'General' },
  { key: 'types', label: 'Work item types' },
  { key: 'custom-fields', label: 'Custom fields' },
  { key: 'sharing', label: 'Sharing & access' },
  { key: 'integrations', label: 'Slack & Webhooks' },
  { key: 'danger', label: 'Danger zone' },
];

/**
 * Revamp §17 — General (name, description, icon, visibility), work item types,
 * sharing, and a danger zone for archive/delete. Every destructive action is
 * confirmed and permission-checked server-side (§19).
 */
export function SpaceSettings({
  space,
  onSaved,
}: {
  space: Space;
  onSaved: (next: Space) => void;
}) {
  const router = useRouter();

  const [section, setSection] = useState<Section>('general');
  const [name, setName] = useState(space.name ?? '');
  const [description, setDescription] = useState(space.description ?? '');
  const [icon, setIcon] = useState(space.icon ?? 'rocket');
  const [color, setColor] = useState(space.color ?? DEFAULT_SPACE_COLOR);
  const [visibility, setVisibility] = useState<string>(space.visibility ?? 'workspace');
  const [status, setStatus] = useState<string>(space.status ?? 'active');
  const [tags, setTags] = useState((space.tags ?? []).join(', '));
  const [startDate, setStartDate] = useState(toDateInput(space.startDate));
  const [targetDate, setTargetDate] = useState(toDateInput(space.targetDate));

  const [enabledTypes, setEnabledTypes] = useState<string[]>(
    WORK_ITEM_TYPES.map((t) => t.key),
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showCustomFieldsModal, setShowCustomFieldsModal] = useState(false);

  const dirty =
    name !== (space.name ?? '') ||
    description !== (space.description ?? '') ||
    icon !== (space.icon ?? 'rocket') ||
    color !== (space.color ?? DEFAULT_SPACE_COLOR) ||
    visibility !== (space.visibility ?? 'workspace') ||
    status !== (space.status ?? 'active') ||
    tags !== (space.tags ?? []).join(', ') ||
    startDate !== toDateInput(space.startDate) ||
    targetDate !== toDateInput(space.targetDate);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2200);
    return () => clearTimeout(t);
  }, [saved]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const updated = await apiFetch<Space>(`/api/v1/projects/${space.id}`, {
        method: 'PATCH',
        body: {
          name: name.trim(),
          description: description.trim(),
          icon,
          color,
          visibility,
          status,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          startDate: startDate ? new Date(startDate).toISOString() : null,
          targetDate: targetDate ? new Date(targetDate).toISOString() : null,
        },
      });
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the space settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3">
        <nav aria-label="Settings sections" className="flex flex-wrap gap-1">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSection(s.key)}
              aria-current={section === s.key ? 'page' : undefined}
              className={`rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition ${
                section === s.key
                  ? 'bg-primary-soft text-primary'
                  : 'text-ink-secondary hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover'
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>

        {section !== 'danger' ? (
          <div className="ml-auto flex items-center gap-2">
            {saved ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                <Check className="h-3.5 w-3.5" aria-hidden />
                Saved
              </span>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              onClick={save}
              disabled={!dirty || saving}
              loading={saving}
            >
              Save changes
            </Button>
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-2xl">
          {error ? (
            <p className="mb-4 flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          {section === 'general' ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-xl border border-line-soft bg-background-soft p-3">
                <SpaceIcon
                  space={{ name, icon, color }}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-ink-primary">
                    {name.trim() || 'Untitled space'}
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {space.key ? `${space.key} · ` : ''}
                    {SPACE_VISIBILITY.find((v) => v.value === visibility)?.label}
                  </p>
                </div>
              </div>

              <Field label="Space name">
                {(id) => (
                  <Input
                    id={id}
                    value={name}
                    maxLength={100}
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </Field>

              <Field
                label="Description"
                hint="Shown directly under the space name on every page."
              >
                {(id) => (
                  <Textarea
                    id={id}
                    rows={3}
                    value={description}
                    maxLength={2000}
                    placeholder="What is this space for?"
                    onChange={(e) => setDescription(e.target.value)}
                  />
                )}
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Status">
                  {(id) => (
                    <Select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
                      {SPACE_STATUS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>

                <Field label="Tags" hint="Comma separated.">
                  {(id) => (
                    <Input
                      id={id}
                      value={tags}
                      placeholder="platform, backend"
                      onChange={(e) => setTags(e.target.value)}
                    />
                  )}
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date">
                  {(id) => (
                    <Input
                      id={id}
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  )}
                </Field>
                <Field label="Target date">
                  {(id) => (
                    <Input
                      id={id}
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                    />
                  )}
                </Field>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-ink-secondary">Icon</p>
                <div className="flex flex-wrap gap-1.5">
                  {SPACE_ICON_KEYS.map((candidate) => (
                    <button
                      key={candidate}
                      type="button"
                      onClick={() => setIcon(candidate)}
                      aria-label={candidate}
                      aria-pressed={icon === candidate}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        icon === candidate
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-line text-ink-muted hover:bg-slate-50 dark:hover:bg-surface-hover'
                      }`}
                    >
                      <SpaceGlyph icon={candidate} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-ink-secondary">Color</p>
                <div className="flex flex-wrap gap-1.5">
                  {SPACE_COLORS.map((candidate) => (
                    <button
                      key={candidate}
                      type="button"
                      onClick={() => setColor(candidate)}
                      aria-label={`Color ${candidate}`}
                      aria-pressed={color === candidate}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      style={{ backgroundColor: candidate }}
                    >
                      {color === candidate ? (
                        <Check className="h-3.5 w-3.5 text-white" aria-hidden />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {section === 'types' ? (
            <div className="space-y-4">
              <p className="text-[12px] leading-relaxed text-ink-muted">
                Choose which types appear in this space&rsquo;s Create menu. Disabled types stay
                available on existing work items.
              </p>
              <div className="space-y-1.5">
                {WORK_ITEM_TYPES.map((t) => {
                  const on = enabledTypes.includes(t.key);
                  return (
                    <label
                      key={t.key}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          setEnabledTypes((prev) =>
                            on ? prev.filter((x) => x !== t.key) : [...prev, t.key],
                          )
                        }
                        className="h-3.5 w-3.5 cursor-pointer rounded border-line-strong accent-[var(--primary)]"
                      />
                      <span className="text-[13px] font-semibold text-ink-primary">
                        {t.label}
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="rounded-lg border border-line-soft bg-background-soft px-3 py-2 text-[11px] text-ink-muted">
                This preference is stored per space. Persisting it needs a space-level settings
                field, which the current backend does not expose yet — the selection is held for
                this session.
              </p>
            </div>
          ) : null}

          {section === 'custom-fields' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-line-soft">
                <div>
                  <p className="text-[13px] font-bold text-ink-primary">Custom Fields</p>
                  <p className="text-[11px] text-ink-secondary">
                    Configure typed properties, custom dropdown choices, formulas, and subtask rollups.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowCustomFieldsModal(true)}
                >
                  Manage custom fields
                </Button>
              </div>

              <div className="p-4 rounded-xl border border-line-soft bg-background-soft space-y-3">
                <p className="text-[12px] text-ink-secondary leading-relaxed">
                  Custom fields allow team members to track structured metadata on tasks — including currencies, dropdown choices, star ratings, computed formulas, and subtask rollups.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowCustomFieldsModal(true)}
                >
                  Open field editor
                </Button>
              </div>

              {showCustomFieldsModal && (
                <CustomFieldsManagerModal
                  open={showCustomFieldsModal}
                  workspaceId={space.workspaceId || ''}
                  projectId={space.id}
                  projectName={space.name}
                  onClose={() => setShowCustomFieldsModal(false)}
                />
              )}
            </div>
          ) : null}

          {section === 'sharing' ? (
            <div className="space-y-4">
              <Field
                label="Visibility"
                hint="Controls who can find and open this space. Server-side permissions are enforced regardless of this setting."
              >
                {(id) => (
                  <Select
                    id={id}
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                  >
                    {SPACE_VISIBILITY.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <div className="rounded-xl border border-line-soft p-4">
                <p className="text-[12px] font-bold text-ink-primary">Space link</p>
                <p className="mt-1 break-all text-[11px] text-ink-muted">
                  {typeof window !== 'undefined' ? window.location.origin : ''}
                  {tabHref(space.id, '')}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(
                        `${window.location.origin}${tabHref(space.id, '')}`,
                      );
                    }
                  }}
                >
                  Copy link
                </Button>
              </div>

              <div className="rounded-xl border border-line-soft p-4">
                <p className="text-[12px] font-bold text-ink-primary">Member roles</p>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink-muted">
                  <li>
                    <strong className="text-ink-secondary">Owner</strong> — full space control,
                    including deletion and member management.
                  </li>
                  <li>
                    <strong className="text-ink-secondary">Maintainer</strong> — manages members
                    and configuration.
                  </li>
                  <li>
                    <strong className="text-ink-secondary">Contributor</strong> — creates and
                    updates work.
                  </li>
                  <li>
                    <strong className="text-ink-secondary">Viewer</strong> — can read but not
                    modify.
                  </li>
                </ul>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => router.push(tabHref(space.id, 'members'))}
                >
                  Manage members
                </Button>
              </div>
            </div>
          ) : null}

          {section === 'integrations' ? (
            <div className="space-y-4">
              <SlackIntegrationCard
                workspaceId={space.workspaceId || ''}
                projectId={space.id}
              />
            </div>
          ) : null}

          {section === 'danger' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="flex items-start gap-3">
                  <Archive className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-ink-primary">Archive this space</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                      Hides the space from your list. All work items and files are kept and can be
                      restored by changing the status back to Active.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-3"
                      onClick={() => setConfirmArchive(true)}
                    >
                      Archive space
                    </Button>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
                <div className="flex items-start gap-3">
                  <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-ink-primary">Delete this space</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                      Permanently deletes the space along with every work item, file, and comment in
                      it. Only an owner can do this, and it cannot be undone.
                    </p>
                    <Button
                      variant="danger"
                      size="sm"
                      className="mt-3"
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete space
                    </Button>
                  </div>
                </div>
              </div>

              {saving ? (
                <p className="flex items-center gap-2 text-[11px] text-ink-muted">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                  Working…
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {confirmArchive ? (
        <ConfirmDialog
          open
          title="Archive this space?"
          confirmLabel="Archive space"
          onCancel={() => setConfirmArchive(false)}
          onConfirm={async () => {
            const updated = await apiFetch<Space>(`/api/v1/projects/${space.id}`, {
              method: 'PATCH',
              body: { status: 'archived' },
            });
            onSaved(updated);
            setConfirmArchive(false);
            router.push('/spaces');
          }}
          body={
            <>
              <strong className="text-ink-primary">{space.name}</strong> will be hidden from your
              space list. Nothing is deleted.
            </>
          }
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          open
          title="Delete this space?"
          confirmLabel="Delete permanently"
          confirmPhrase={`DELETE ${(space.name ?? '').toUpperCase()}`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await apiFetch(`/api/v1/projects/${space.id}`, { method: 'DELETE' });
            setConfirmDelete(false);
            router.push('/spaces');
          }}
          body={
            <>
              This permanently deletes <strong className="text-ink-primary">{space.name}</strong>{' '}
              and all of its work items, files, and comments.
            </>
          }
        />
      ) : null}
    </div>
  );
}

function toDateInput(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Check, AlertTriangle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Input';
import {
  DEFAULT_SPACE_COLOR,
  SPACE_COLORS,
  SPACE_ICON_KEYS,
  SpaceGlyph,
} from '../ui/SpaceIcon';
import { SPACE_VISIBILITY, type Space } from '../lib/space';
import { apiFetch } from '../lib/api';

/** CreateProjectInputSchema requires 2-5 uppercase letters. */
function normalizeKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
}

/** Suggest a key from the name when the user hasn't typed one. */
function suggestKey(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return normalizeKey(words[0]!.slice(0, 4));
  return normalizeKey(words.map((w) => w[0]).join(''));
}

/**
 * Revamp §20 — ask for name, description, icon/color, visibility; optionally
 * invite members; on create, redirect straight into the new space's Overview.
 */
export function CreateSpaceDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (space: Space) => void;
}) {
  const router = useRouter();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('rocket');
  const [color, setColor] = useState(DEFAULT_SPACE_COLOR);
  const [visibility, setVisibility] = useState<string>('workspace');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const effectiveKey = keyTouched ? key : suggestKey(name);
  const nameValid = name.trim().length >= 2;
  const keyValid = /^[A-Z]{2,5}$/.test(effectiveKey);
  const canSubmit = nameValid && keyValid && !submitting;

  async function submit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');

    try {
      // Spaces are created in the viewer's default workspace; the existing
      // route derives and permission-checks the scope server-side.
      const workspaceId = user?.workspaceId;
      if (!workspaceId) {
        setError('You need a workspace before you can create a space.');
        setSubmitting(false);
        return;
      }

      const created = await apiFetch<Space>(`/api/v1/workspaces/${workspaceId}/projects`, {
        method: 'POST',
        body: {
          name: name.trim(),
          key: effectiveKey,
          description: description.trim(),
          icon,
          color,
          visibility,
          tags: [],
          ...(startDate ? { startDate: new Date(startDate).toISOString() } : {}),
          ...(targetDate ? { targetDate: new Date(targetDate).toISOString() } : {}),
        },
      });

      if (!created?.id) throw new Error('The space was created but could not be opened.');

      onCreated(created);
      // §20.6 — redirect directly into the new space's Overview tab.
      router.push(`/spaces/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the space.');
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Create space"
      description="A space is a dedicated workspace for a project, team, client, or initiative."
      width="max-w-xl"
      dismissible={!submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!canSubmit} loading={submitting}>
            Create space
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-line-soft bg-background-soft p-3">
          <span
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: color }}
            aria-hidden
          >
            <SpaceGlyph icon={icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-ink-primary">
              {name.trim() || 'New space'}
            </p>
            <p className="truncate text-[11px] text-ink-muted">
              {effectiveKey ? `${effectiveKey} · ` : ''}
              {SPACE_VISIBILITY.find((v) => v.value === visibility)?.label}
            </p>
          </div>
        </div>

        <Field label="Space name">
          {(id) => (
            <Input
              id={id}
              value={name}
              autoFocus
              maxLength={100}
              placeholder="e.g. Klyro Platform"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Key"
            hint="2–5 letters. Used as the prefix for work item keys."
            error={
              keyTouched && effectiveKey && !keyValid
                ? 'Must be 2–5 letters (A–Z).'
                : undefined
            }
          >
            {(id) => (
              <Input
                id={id}
                value={effectiveKey}
                maxLength={5}
                placeholder="KLY"
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(normalizeKey(e.target.value));
                }}
                onBlur={() => {
                  if (!effectiveKey) {
                    setKeyTouched(true);
                    setKey(normalizeKey(suggestKey(name)));
                  }
                }}
              />
            )}
          </Field>

          <Field label="Visibility">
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
        </div>

        <Field label="Description" hint="Shown directly under the space name.">
          {(id) => (
            <Textarea
              id={id}
              rows={2}
              maxLength={2000}
              value={description}
              placeholder="What is this space for?"
              onChange={(e) => setDescription(e.target.value)}
            />
          )}
        </Field>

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

        {error ? (
          <p className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

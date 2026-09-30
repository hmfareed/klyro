'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Input';
import { apiFetch, ApiError } from '../lib/api';
import {
  WORK_ITEM_TYPES,
  WORK_PRIORITIES,
  WORK_STATUSES,
  type WorkItem,
} from '../lib/space';
import { statusTone } from '../ui/Badge';

/**
 * Revamp §8 — the Create button belongs to the space header and opens a menu of
 * work item types. This dialog is the "simple" path: type, title, then the
 * fields that matter. Creation preserves the current space and tab context.
 */
export function CreateWorkItemDialog({
  spaceId,
  open,
  defaultType = 'task',
  onClose,
  onCreated,
}: {
  spaceId: string;
  open: boolean;
  defaultType?: string;
  onClose: () => void;
  onCreated: (item: WorkItem) => void;
}) {
  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<string>('todo');
  const [priority, setPriority] = useState<string>('medium');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');

  const [members, setMembers] = useState<
    { id: string; name?: string | null; username?: string | null; avatarUrl?: string | null }[]
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Reset whenever the dialog is (re)opened so a previous draft never leaks in.
  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setTitle('');
    setDescription('');
    setStatus('todo');
    setPriority('medium');
    setAssignee('');
    setDueDate('');
    setError('');

    const controller = new AbortController();
    let active = true;
    apiFetch<any[]>(`/api/v1/projects/${spaceId}/members`, { signal: controller.signal })
      .then((rows) => {
        if (!active) return;
        setMembers(
          (Array.isArray(rows) ? rows : [])
            .map((row) => row?.user)
            .filter(Boolean)
            .map((u: any) => ({
              id: String(u.id ?? u._id),
              name: u.name,
              username: u.username,
              avatarUrl: u.avatarUrl,
            })),
        );
      })
      .catch(() => {
        /* assignee is optional — a failure here must not block creation */
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, defaultType, spaceId]);

  const canSubmit = title.trim().length > 0 && !submitting;

  async function submit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');

    try {
      const created = await apiFetch<WorkItem>(`/api/v1/projects/${spaceId}/tasks`, {
        method: 'POST',
        body: {
          title: title.trim(),
          description: description.trim(),
          type,
          status,
          priority,
          assigneeIds: assignee ? [assignee] : [],
          labelIds: [],
          ...(dueDate ? { dueDate: new Date(dueDate).toISOString() } : {}),
        },
      });
      onCreated(created);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Could not create the work item.',
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create work item"
      description={`This will be added to the current space.`}
      width="max-w-xl"
      dismissible={!submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!canSubmit} loading={submitting}>
            Create
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field label="Type">
          {(id) => (
            <Select id={id} value={type} onChange={(e) => setType(e.target.value)}>
              {WORK_ITEM_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field label="Title">
          {(id) => (
            <Input
              id={id}
              autoFocus
              maxLength={500}
              value={title}
              placeholder="What needs to be done?"
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
        </Field>

        <Field label="Description">
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              maxLength={50000}
              value={description}
              placeholder="Add more detail…"
              onChange={(e) => setDescription(e.target.value)}
            />
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            {(id) => (
              <Select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
                {WORK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusTone(s).label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Priority">
            {(id) => (
              <Select id={id} value={priority} onChange={(e) => setPriority(e.target.value)}>
                {WORK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p === 'no_priority' ? 'No priority' : p[0]!.toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Assignee">
            {(id) => (
              <Select
                id={id}
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.username}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Due date">
            {(id) => (
              <Input
                id={id}
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            )}
          </Field>
        </div>

        {members.length > 0 ? (
          <p className="text-[11px] text-ink-muted">
            {members.length} member{members.length === 1 ? '' : 's'} can be assigned.
          </p>
        ) : null}

        {error ? (
          <p className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
            <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}

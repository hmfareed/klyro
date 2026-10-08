'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  Paperclip,
  MessageSquare,
  Send,
  ExternalLink,
  Clock,
  Trash2,
  Archive,
  Sparkles,
} from 'lucide-react';
import { Avatar, UnassignedAvatar } from '../ui/Avatar';
import { Tag, statusTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Input';
import { Skeleton } from '../ui/States';
import { ConfirmDialog } from '../dialogs/ConfirmDialog';
import { apiFetch, formatDate, isOverdue, timeAgo } from '../lib/api';
import {
  WORK_ITEM_TYPES,
  WORK_PRIORITIES,
  WORK_STATUSES,
  workItemHref,
  type Member,
  type WorkItem,
} from '../lib/space';
import { BookmarkToggle } from '@/components/bookmarks/BookmarkToggle';

interface Comment {
  id: string;
  body: string;
  createdAt?: string;
  author?: { id?: string; name?: string | null; username?: string; avatarUrl?: string | null } | null;
}

/**
 * Revamp §12 — title, key, description, status, assignee, reporter, priority,
 * labels, dates, activity. Inline editing for fields the user can change;
 * comments in chronological order; closing returns to the previous view.
 *
 * Rendered as a right-hand drawer rather than a page so the List/Board context
 * and its filters are preserved (§27).
 */
export function WorkItemDrawer({
  item,
  spaceId,
  members,
  onClose,
  onChanged,
  onDeleted,
}: {
  item: WorkItem;
  spaceId: string;
  members: Member[];
  onClose: () => void;
  onChanged: () => void;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<WorkItem>(item);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);

  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(item);
  }, [item]);

  // Revamp §22 — Escape closes, focus moves into the drawer.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const t = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(t);
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setCommentsLoading(true);

    apiFetch<Comment[]>(`/api/v1/tasks/${item.id}/comments`, { signal: controller.signal })
      .then((rows) => {
        if (active) setComments(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setComments([]);
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [item.id]);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(t);
  }, [saved]);

  const patch = useCallback(
    async (changes: Record<string, unknown>) => {
      const previous = draft;
      setDraft((d) => ({ ...d, ...changes }));
      setSaving(true);
      setError('');
      try {
        const updated = await apiFetch<WorkItem>(`/api/v1/tasks/${item.id}`, {
          method: 'PATCH',
          body: changes,
        });
        if (updated && typeof updated === 'object') {
          setDraft((d) => ({ ...d, ...updated }));
        }
        setSaved(true);
        onChanged();
      } catch (err) {
        setDraft(previous);
        setError(err instanceof Error ? err.message : 'Could not save the change.');
      } finally {
        setSaving(false);
      }
    },
    [draft, item.id, onChanged],
  );

  const postComment = async () => {
    const body = commentBody.trim();
    if (!body) return;
    setPosting(true);
    setError('');
    try {
      const created = await apiFetch<Comment>(`/api/v1/tasks/${item.id}/comments`, {
        method: 'POST',
        body: { body },
      });
      setComments((prev) => [...prev, created]);
      setCommentBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post the comment.');
    } finally {
      setPosting(false);
    }
  };

  const assigneeIds = draft.assigneeIds ?? [];
  const assignee = members.find((m) => assigneeIds.includes(String(m.id))) ?? null;
  const attachments = (draft as unknown as { attachments?: any[] }).attachments ?? [];
  const overdue = isOverdue(draft.dueDate, draft.status);

  return (
    <>
      <div
        className="fixed inset-0 z-[88] bg-overlay/30"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Work item ${draft.key ?? ''} ${draft.title}`}
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-[89] flex w-full max-w-[640px] flex-col border-l border-line bg-white shadow-lg outline-none dark:bg-surface-raised"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-line-soft px-5 py-3.5">
          <div className="min-w-0 flex-1">
            {draft.key ? (
              <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                {draft.key}
              </p>
            ) : null}
            <h2 className="mt-0.5 text-[15px] font-bold leading-snug text-ink-primary">
              {draft.title}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('klyro:open-ai-assistant', {
                    detail: { projectId: draft.projectId || spaceId, taskId: draft.id },
                  })
                );
              }}
              aria-label="Ask Mako about this work item"
              title="Ask Mako AI about this item (⌘J)"
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-purple-200 dark:border-purple-900/60 bg-gradient-to-r from-purple-50 via-indigo-50/60 to-blue-50/50 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-blue-950/30 text-purple-700 dark:text-purple-300 text-xs font-semibold hover:border-purple-400 dark:hover:border-purple-600 transition"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
              <span className="font-medium">Ask Mako</span>
            </button>
            <BookmarkToggle
              workspaceId={draft.workspaceId}
              resourceType="task"
              resourceId={String(draft.id)}
              title={draft.title}
              subtitle={draft.key}
              url={workItemHref(draft.projectId || spaceId, String(draft.id))}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close work item"
              className="shrink-0 rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-hover"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status">
              {(id) => (
                <Select
                  id={id}
                  value={draft.status ?? 'todo'}
                  onChange={(e) => void patch({ status: e.target.value })}
                >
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
                <Select
                  id={id}
                  value={draft.priority ?? 'medium'}
                  onChange={(e) => void patch({ priority: e.target.value })}
                >
                  {WORK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p === 'no_priority' ? 'No priority' : p[0]!.toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Type">
              {(id) => (
                <Select
                  id={id}
                  value={draft.type ?? 'task'}
                  onChange={(e) => void patch({ type: e.target.value })}
                >
                  {WORK_ITEM_TYPES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Assignee">
              {(id) => (
                <Select
                  id={id}
                  value={assignee ? String(assignee.id) : ''}
                  onChange={(e) =>
                    void patch({ assigneeIds: e.target.value ? [e.target.value] : [] })
                  }
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={String(m.id)} value={String(m.id)}>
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
                  value={toDateInput(draft.dueDate)}
                  onChange={(e) =>
                    void patch({
                      dueDate: e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    })
                  }
                />
              )}
            </Field>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-ink-secondary">Reporter</p>
              <p className="flex h-[38px] items-center gap-2 text-[13px] text-ink-secondary">
                <UnassignedAvatar size="xs" />
                {draft.reporterId ? 'Team member' : 'Unassigned'}
              </p>
            </div>
          </div>

          {error ? (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
              {error}
            </p>
          ) : null}

          <div className="mt-5">
            <label
              htmlFor="wi-description"
              className="mb-1.5 block text-xs font-semibold text-ink-secondary"
            >
              Description
            </label>
            <Textarea
              id="wi-description"
              rows={6}
              value={draft.description ?? ''}
              placeholder="Add more detail…"
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              onBlur={() => {
                if ((draft.description ?? '') !== (item.description ?? '')) {
                  void patch({ description: draft.description ?? '' });
                }
              }}
            />
          </div>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <Paperclip className="h-3.5 w-3.5" aria-hidden />
              Attachments
              <span className="font-normal text-ink-muted">({attachments.length})</span>
            </p>
            {attachments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11px] text-ink-muted">
                No attachments yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {attachments.map((att: any, index: number) => (
                  <li
                    key={att.id ?? index}
                    className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2"
                  >
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink-primary">
                      {att.name}
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-muted">
                      {att.size ? `${Math.round(att.size / 1024)} KB` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-5">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden />
              Activity
              <span className="font-normal text-ink-muted">({comments.length})</span>
            </p>

            <div className="space-y-3">
              <div className="flex gap-2.5">
                <span className="shrink-0">
                  <MessageSquare className="mt-0.5 h-3.5 w-3.5 text-ink-muted" aria-hidden />
                </span>
                <p className="text-[12px] leading-relaxed text-ink-secondary">
                  <span className="font-semibold text-ink-primary">Created</span>{' '}
                  {timeAgo(draft.createdAt) || 'recently'}
                </p>
              </div>

              {commentsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-2/3" />
                </div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex gap-2.5">
                    <Avatar
                      name={comment.author?.name ?? 'Klyro'}
                      avatarUrl={comment.author?.avatarUrl}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px]">
                        <span className="font-semibold text-ink-primary">
                          {comment.author?.name ?? comment.author?.username ?? 'Someone'}
                        </span>{' '}
                        <span className="text-ink-muted">{timeAgo(comment.createdAt)}</span>
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-ink-secondary">
                        {comment.body}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4">
              <label htmlFor="wi-comment" className="sr-only">
                Add a comment. Use @username to mention someone.
              </label>
              <Textarea
                id="wi-comment"
                rows={2}
                value={commentBody}
                placeholder="Add a comment… Use @username to mention someone."
                onChange={(e) => setCommentBody(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void postComment();
                  }
                }}
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] text-ink-muted">@username notifies a teammate</span>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={postComment}
                  disabled={!commentBody.trim() || posting}
                  loading={posting}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden />
                  Comment
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-1.5 border-t border-line-soft pt-4 text-[11px] text-ink-muted">
            <p className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" aria-hidden />
              Created {formatDate(draft.createdAt) || '—'}
            </p>
            <p className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" aria-hidden />
              Last updated {timeAgo(draft.updatedAt) || '—'}
            </p>
            {draft.dueDate ? (
              <p className="flex items-center gap-1.5">
                <Clock className="h-3 w-3" aria-hidden />
                Due {formatDate(draft.dueDate)}
                {overdue ? <Tag tone="danger">Overdue</Tag> : null}
              </p>
            ) : null}
          </div>
        </div>

        <footer className="flex shrink-0 items-center gap-2 border-t border-line-soft px-5 py-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirmArchive(true)}
            disabled={saving}
          >
            <Archive className="h-3.5 w-3.5" aria-hidden />
            Archive
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDelete(true)}
            disabled={saving}
            className="text-danger hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            Delete
          </Button>

          <span className="ml-auto flex items-center gap-2">
            {saving ? (
              <span className="text-[11px] font-semibold text-ink-muted">Saving…</span>
            ) : saved ? (
              <span className="text-[11px] font-semibold text-success">Saved</span>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push(`/spaces/${spaceId}/list`)}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Open in List
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              Done
            </Button>
          </span>
        </footer>
      </div>

      {confirmArchive ? (
        <ConfirmDialog
          open
          title="Archive this work item?"
          confirmLabel="Archive"
          onCancel={() => setConfirmArchive(false)}
          onConfirm={async () => {
            await patch({ archivedAt: new Date().toISOString() });
            setConfirmArchive(false);
            onChanged();
            onClose();
          }}
          body={
            <>
              <strong className="text-ink-primary">{draft.title}</strong> will be archived and
              removed from this list. It can be restored later.
            </>
          }
        />
      ) : null}

      {confirmDelete ? (
        <ConfirmDialog
          open
          title="Delete this work item?"
          confirmLabel="Delete permanently"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await apiFetch(`/api/v1/tasks/${item.id}`, { method: 'DELETE' });
            setConfirmDelete(false);
            onChanged();
            onDeleted?.();
            onClose();
          }}
          body={
            <>
              This permanently deletes{' '}
              <strong className="text-ink-primary">{draft.title}</strong> and its comments and
              attachments. This cannot be undone.
            </>
          }
        />
      ) : null}
    </>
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

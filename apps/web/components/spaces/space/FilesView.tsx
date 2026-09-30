'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  FolderOpen,
  Search,
  Upload,
  Paperclip,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Archive,
  Download,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { EmptyState, ErrorState, PermissionDenied, SkeletonRows } from '../ui/States';
import { Avatar } from '../ui/Avatar';
import { apiFetchEnvelope, timeAgo } from '../lib/api';
import type { WorkItem } from '../lib/space';

const PAGE_LIMIT = 200;

/** Task.attachments is embedded in the task payload, so no N+1 fetch needed. */
interface Attachment {
  id?: string;
  name?: string;
  size?: number;
  mimeType?: string;
  key?: string;
  url?: string;
  uploadedBy?: string | null;
  createdAt?: string;
}

interface Row {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  url?: string;
  uploadedAt?: string;
  workItem: WorkItem;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

function typeFor(mime?: string): string {
  if (!mime) return 'other';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('text/') || mime.includes('pdf')) return 'document';
  if (mime.includes('zip') || mime.includes('tar') || mime.includes('compressed')) {
    return 'archive';
  }
  return 'other';
}

function Glyph({ kind }: { kind: string }) {
  if (kind === 'image') return <ImageIcon className="h-4 w-4" />;
  if (kind === 'document') return <FileText className="h-4 w-4" />;
  if (kind === 'archive') return <Archive className="h-4 w-4" />;
  return <FileIcon className="h-4 w-4" />;
}

/**
 * Revamp §15 — space files in a list with filename, type, uploader, updated date
 * and size; search and type filtering; permissions inherit from the space.
 *
 * The backend has no space-level file store — uploads are attached to work
 * items — so this aggregates the attachments across the space's work items.
 */
export function FilesView({
  spaceId,
  spaceName,
  onOpenItem,
}: {
  spaceId: string;
  spaceName?: string;
  onOpenItem: (item: WorkItem) => void;
}) {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetchEnvelope<{ data?: WorkItem[] }>(
      `/api/v1/projects/${spaceId}/tasks?limit=${PAGE_LIMIT}`,
      { signal: controller.signal },
    )
      .then((json) => {
        if (!active) return;
        setItems(Array.isArray(json?.data) ? json.data : []);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = (err as { status?: number })?.status ?? 0;
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Could not load files');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, nonce]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const item of items) {
      const list = (item as unknown as { attachments?: Attachment[] }).attachments ?? [];
      for (const [index, att] of list.entries()) {
        out.push({
          id: `${item.id}-${att.id ?? index}`,
          name: att.name ?? 'Untitled file',
          size: att.size ?? 0,
          mimeType: att.mimeType ?? '',
          url: att.url,
          uploadedAt: att.createdAt ?? item.updatedAt,
          workItem: item,
        });
      }
    }
    return out.sort(
      (a, b) =>
        new Date(b.uploadedAt ?? 0).getTime() - new Date(a.uploadedAt ?? 0).getTime(),
    );
  }, [items]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (type !== 'all' && typeFor(row.mimeType) !== type) return false;
      if (needle) {
        const haystack = `${row.name} ${row.workItem.title} ${row.mimeType}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, search, type]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const kind = typeFor(row.mimeType);
      counts[kind] = (counts[kind] ?? 0) + 1;
    }
    return counts;
  }, [rows]);

  if (denied) return <PermissionDenied />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files…"
            aria-label="Search files"
            className="h-9 pl-9"
          />
        </div>

        <Select
          value={type}
          onChange={(e) => setType(e.target.value)}
          aria-label="Filter by file type"
          className="h-9 w-auto min-w-[150px]"
        >
          <option value="all">All types ({rows.length})</option>
          {Object.entries(typeCounts).map(([kind, count]) => (
            <option key={kind} value={kind}>
              {kind[0]!.toUpperCase() + kind.slice(1)} ({count})
            </option>
          ))}
        </Select>

        <div className="ml-auto">
          <Button
            variant="secondary"
            size="sm"
            disabled
            title="Uploads are attached to a work item. Open a work item to add a file."
          >
            <Upload className="h-3.5 w-3.5" aria-hidden />
            Upload file
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {error && items.length === 0 ? (
          <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
        ) : loading ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <SkeletonRows rows={6} columns={3} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" />}
            title="No files yet"
            body={`Files attached to work items in ${spaceName ?? 'this space'} appear here. Open a work item and attach a file to get started.`}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching files"
            body={
              <>
                Nothing matches “{search.trim()}” with this filter.{' '}
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setType('all');
                  }}
                  className="font-semibold text-primary hover:underline"
                >
                  Clear search
                </button>
              </>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line-soft text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="px-4 py-2.5 font-bold">
                      Name
                    </th>
                    <th scope="col" className="w-[110px] px-3 py-2.5 font-bold">
                      Type
                    </th>
                    <th scope="col" className="w-[120px] px-3 py-2.5 font-bold">
                      Work item
                    </th>
                    <th scope="col" className="w-[100px] px-3 py-2.5 font-bold">
                      Updated
                    </th>
                    <th scope="col" className="w-[90px] px-3 py-2.5 text-right font-bold">
                      Size
                    </th>
                    <th scope="col" className="w-10 px-3 py-2.5">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {filtered.map((row) => (
                    <tr
                      key={row.id}
                      className="transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                    >
                      <td className="px-4 py-2.5">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                            <Glyph kind={typeFor(row.mimeType)} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-ink-primary">
                              {row.name}
                            </span>
                            {row.workItem.key ? (
                              <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                                {row.workItem.key}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] capitalize text-ink-secondary">
                        {row.mimeType?.split('/')[1] ?? typeFor(row.mimeType)}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenItem(row.workItem)}
                          className="block max-w-[110px] truncate text-[12px] text-primary transition hover:underline"
                        >
                          {row.workItem.title}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-ink-muted">
                        {timeAgo(row.uploadedAt)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[12px] text-ink-secondary">
                        {formatBytes(row.size)}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.url ? (
                          <a
                            href={row.url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${row.name}`}
                            className="inline-flex rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200 hover:text-ink-primary dark:hover:bg-surface-hover"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenItem(row.workItem)}
                            aria-label={`Open work item for ${row.name}`}
                            className="inline-flex rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200 hover:text-ink-primary dark:hover:bg-surface-hover"
                          >
                            <Paperclip className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-line-soft px-4 py-2.5 text-[11px] font-medium text-ink-muted">
              {filtered.length} file{filtered.length === 1 ? '' : 's'}
              {filtered.length !== rows.length ? ` of ${rows.length}` : ''}
            </div>
          </div>
        )}

        {rows.length > 0 ? (
          <p className="mt-3 flex items-center gap-1.5 text-center text-[11px] text-ink-muted">
            <Avatar name="Klyro" size="xs" />
            Files inherit this space's permissions. Uploads are attached to a work item.
          </p>
        ) : null}
      </div>
    </div>
  );
}

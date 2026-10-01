'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { Button } from '../ui/Button';
import { Field, Input, Select } from '../ui/Input';
import { Dialog } from '../ui/Dialog';
import { Avatar } from '../ui/Avatar';
import { apiFetch, apiFetchEnvelope, useDebounced } from '../lib/api';
import type { Member } from '../lib/space';

const ROLES = [
  { value: 'contributor', label: 'Contributor' },
  { value: 'viewer', label: 'Viewer' },
  { value: 'maintainer', label: 'Maintainer' },
  { value: 'owner', label: 'Owner' },
] as const;

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Jira parity — "Add people": type an email, name or @username, pick a role,
 * add them to the space. Resolves against /api/v1/people (the project members
 * endpoint only accepts an existing userId), so an unknown email explains the
 * org-level invite path instead of failing silently.
 */
export function SpaceInviteDialog({
  open,
  spaceId,
  spaceName,
  onClose,
  onInvited,
}: {
  open: boolean;
  spaceId: string;
  spaceName?: string;
  onClose: () => void;
  onInvited?: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<Member[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [role, setRole] = useState<string>('contributor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const debounced = useDebounced(query, 300);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedId('');
    setRole('contributor');
    setError('');
    setDone('');
    setCandidates([]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let active = true;
    const q = debounced.trim();
    apiFetchEnvelope<{ data?: any[] }>(
      `/api/v1/people?limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`,
      { signal: controller.signal },
    )
      .then((json) => {
        if (!active) return;
        const list = Array.isArray(json?.data) ? json.data : [];
        setCandidates(
          list.map((u: any) => ({
            id: String(u.id ?? u._id),
            name: u.name,
            username: u.username,
            email: u.email,
            avatarUrl: u.avatarUrl,
          })),
        );
      })
      .catch(() => {
        if (active) setCandidates([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [open, debounced]);

  const selected = useMemo(
    () => candidates.find((c) => c.id === selectedId),
    [candidates, selectedId],
  );

  // If the query is an exact email/username match, pre-select it.
  useEffect(() => {
    if (selectedId) return;
    const needle = query.trim().toLowerCase();
    if (!needle) return;
    const exact = candidates.find(
      (c) =>
        c.email?.toLowerCase() === needle ||
        c.username?.toLowerCase() === needle.replace(/^@/, ''),
    );
    if (exact) setSelectedId(exact.id);
  }, [candidates, query, selectedId]);

  const submit = async () => {
    if (!selectedId || busy) return;
    setBusy(true);
    setError('');
    setDone('');
    try {
      await apiFetch(`/api/v1/projects/${spaceId}/members`, {
        method: 'POST',
        body: { userId: selectedId, role },
      });
      setDone(`${selected?.name || selected?.username || 'Member'} added to ${spaceName || 'this space'}.`);
      onInvited?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the member.');
    } finally {
      setBusy(false);
    }
  };

  const queryIsEmail = isEmail(query);
  const noMatch = query.trim() && candidates.length === 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Add people${spaceName ? ` to ${spaceName}` : ''}`}
      description="Invite by email, name, or username. Only existing Klyro users can be added directly."
      width="max-w-lg"
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {done ? 'Close' : 'Cancel'}
          </Button>
          <Button variant="primary" onClick={submit} disabled={!selectedId || busy} loading={busy}>
            Add member
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Email, name, or username">
          {(id) => (
            <Input
              id={id}
              autoFocus
              value={query}
              placeholder="e.g. ada@example.com or @ada"
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedId('');
                setDone('');
              }}
            />
          )}
        </Field>

        <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-line p-1">
          {candidates.length === 0 ? (
            <p className="px-2.5 py-6 text-center text-[12px] text-ink-muted">
              {query.trim()
                ? queryIsEmail
                  ? `No Klyro user found for ${query.trim()}.`
                  : 'No matching people. Try an email or @username.'
                : 'Start typing to search people.'}
            </p>
          ) : (
            candidates.map((person) => {
              const active = selectedId === person.id;
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(person.id);
                    setDone('');
                    setError('');
                  }}
                  aria-pressed={active}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                    active ? 'bg-primary-soft' : 'hover:bg-slate-50 dark:hover:bg-surface-hover'
                  }`}
                >
                  <Avatar name={person.name} avatarUrl={person.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink-primary">
                      {person.name || person.username}
                    </span>
                    <span className="block truncate text-[11px] text-ink-muted">
                      {person.email ? person.email : person.username ? `@${person.username}` : ''}
                      {person.username && person.email ? ` · @${person.username}` : ''}
                    </span>
                  </span>
                  {active ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
                </button>
              );
            })
          )}
        </div>

        {noMatch && queryIsEmail ? (
          <p className="rounded-lg border border-line-soft bg-background-soft px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
            <strong className="text-ink-secondary">{query.trim()}</strong> isn&apos;t on Klyro
            yet.{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/organizations');
              }}
              className="font-semibold text-primary hover:underline"
            >
              Invite them at the organization level
            </button>{' '}
            first, then add them here by username.
          </p>
        ) : null}

        <Field label="Role" hint="Viewers can read but not modify. Owners have full control.">
          {(id) => (
            <Select id={id} value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          )}
        </Field>

        {error ? (
          <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[11px] font-medium text-danger dark:border-red-900 dark:bg-red-950/40">
            {error}
          </p>
        ) : null}
        {done ? (
          <p className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[11px] font-medium text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300">
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {done}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

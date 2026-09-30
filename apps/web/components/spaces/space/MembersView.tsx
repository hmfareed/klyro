'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, MoreHorizontal, Trash2, Shield, Clock, Mail } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Input';
import { Dialog } from '../ui/Dialog';
import { Field } from '../ui/Input';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '../ui/Menu';
import { Avatar } from '../ui/Avatar';
import { EmptyState, ErrorState, PermissionDenied, SkeletonRows } from '../ui/States';
import { ConfirmDialog } from '../dialogs/ConfirmDialog';
import { apiFetch, apiFetchEnvelope, timeAgo } from '../lib/api';
import { tabHref, type Member, type Space } from '../lib/space';

/** ProjectMember.role in @klyro/db — the server rejects anything outside this set. */
const ROLES = [
  { value: 'owner', label: 'Owner' },
  { value: 'maintainer', label: 'Maintainer' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'viewer', label: 'Viewer' },
] as const;

const ROLE_TONE: Record<string, string> = {
  owner: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
  maintainer: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900',
  contributor: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-surface-sunken dark:text-slate-200 dark:border-line',
  viewer: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-surface-sunken dark:text-slate-400 dark:border-line',
};

interface Row extends Member {
  role: string;
}

/**
 * Revamp §16 — members with avatar, name, email, role and activity; primary
 * action is Invite people; owners/maintainers can change roles or remove
 * members. Removing explains what access is lost.
 */
export function MembersView({
  spaceId,
  spaceName,
}: {
  spaceId: string;
  spaceName?: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [denied, setDenied] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [error2, setError2] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    apiFetch<any[]>(`/api/v1/projects/${spaceId}/members`, { signal: controller.signal })
      .then((list) => {
        if (!active) return;
        setRows(
          (Array.isArray(list) ? list : []).map((row) => {
            const u = row?.user ?? {};
            return {
              id: String(u.id ?? u._id ?? row.userId ?? row.id),
              userId: String(row.userId ?? u.id ?? ''),
              name: u.name,
              username: u.username,
              email: u.email,
              avatarUrl: u.avatarUrl,
              jobTitle: u.jobTitle,
              role: String(row.role ?? 'viewer'),
              joinedAt: row.joinedAt ?? row.createdAt,
            };
          }),
        );
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const status = (err as { status?: number })?.status ?? 0;
        setDenied(status === 403 || status === 404);
        setError(err instanceof Error ? err.message : 'Could not load members');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [spaceId, nonce]);

  const changeRole = async (row: Row, role: string) => {
    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, role } : r)));
    setError2('');
    try {
      await apiFetch(`/api/v1/projects/${spaceId}/members/${row.userId || row.id}`, {
        method: 'PATCH',
        body: { role },
      });
    } catch (err) {
      setRows((prev) => prev.map((r) => (r.id === row.id ? row : r)));
      setError2(err instanceof Error ? err.message : 'Could not change the role.');
    }
  };

  const removeMember = async (row: Row) => {
    setError2('');
    try {
      await apiFetch(`/api/v1/projects/${spaceId}/members/${row.userId || row.id}`, {
        method: 'DELETE',
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      setRemoving(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not remove the member.';
      setError2(message);
      throw new Error(message);
    }
  };

  if (denied) return <PermissionDenied />;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-5 py-3">
        <p className="flex-1 text-[12px] text-ink-muted">
          {rows.length} member{rows.length === 1 ? '' : 's'}
          {spaceName ? ` in ${spaceName}` : ''}
        </p>
        <Button variant="primary" size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus className="h-3.5 w-3.5" aria-hidden />
          Invite people
        </Button>
      </div>

      {error2 ? (
        <p className="border-b border-line-soft bg-red-50 px-5 py-2 text-[11px] font-medium text-danger dark:bg-red-950/40">
          {error2}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {error && rows.length === 0 ? (
          <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
        ) : loading ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <SkeletonRows rows={5} columns={3} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<UserPlus className="h-5 w-5" />}
            title="No members yet"
            body="Invite people so they can see and contribute to this space."
            action={
              <Button variant="primary" onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" aria-hidden />
                Invite people
              </Button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line-soft text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <th scope="col" className="px-4 py-2.5 font-bold">
                      Person
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Email
                    </th>
                    <th scope="col" className="w-[160px] px-3 py-2.5 font-bold">
                      Role
                    </th>
                    <th scope="col" className="w-[130px] px-3 py-2.5 font-bold">
                      Joined
                    </th>
                    <th scope="col" className="w-10 px-3 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="transition hover:bg-slate-50 dark:hover:bg-surface-hover"
                    >
                      <td className="px-4 py-2.5">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={row.name} avatarUrl={row.avatarUrl} size="sm" />
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold text-ink-primary">
                              {row.name || row.username || 'Unknown'}
                            </span>
                            {row.username ? (
                              <span className="block truncate text-[11px] text-ink-muted">
                                @{row.username}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {row.email ? (
                          <span className="flex items-center gap-1.5 text-[12px] text-ink-secondary">
                            <Mail className="h-3 w-3 shrink-0 text-ink-muted" aria-hidden />
                            <span className="truncate">{row.email}</span>
                          </span>
                        ) : (
                          <span className="text-[12px] text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            ROLE_TONE[row.role] ?? ROLE_TONE.viewer
                          }`}
                        >
                          {row.role === 'owner' ? (
                            <Shield className="h-2.5 w-2.5" aria-hidden />
                          ) : null}
                          {row.role[0]!.toUpperCase() + row.role.slice(1)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                          <Clock className="h-3 w-3" aria-hidden />
                          {timeAgo(row.joinedAt) || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Menu
                          width="w-48"
                          trigger={(props) => (
                            <button
                              type="button"
                              {...props}
                              aria-label={`Actions for ${row.name ?? 'member'}`}
                              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-slate-200 hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden />
                            </button>
                          )}
                        >
                          {(close) => (
                            <>
                              <MenuLabel>Change role</MenuLabel>
                              {ROLES.map((r) => (
                                <MenuItem
                                  key={r.value}
                                  disabled={row.role === r.value}
                                  onClick={() => {
                                    close();
                                    void changeRole(row, r.value);
                                  }}
                                >
                                  {r.label}
                                </MenuItem>
                              ))}
                              <MenuSeparator />
                              <MenuItem
                                danger
                                onClick={() => {
                                  close();
                                  setRemoving(row);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                Remove member
                              </MenuItem>
                            </>
                          )}
                        </Menu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <InviteDialog
        open={inviteOpen}
        spaceId={spaceId}
        onClose={() => setInviteOpen(false)}
        onInvited={() => setNonce((n) => n + 1)}
      />

      {removing ? (
        <ConfirmDialog
          open
          title="Remove this member?"
          confirmLabel="Remove member"
          onCancel={() => setRemoving(null)}
          onConfirm={() => removeMember(removing)}
          body={
            <>
              <strong className="text-ink-primary">{removing.name ?? removing.username}</strong>{' '}
              will lose access to this space. They will no longer be able to view or edit its
              work items, files, or members. Existing work they created stays in the space.
            </>
          }
        />
      ) : null}
    </div>
  );
}

/**
 * Inviting needs a person-search endpoint, which the project surface does not
 * expose — only workspace members can be added directly. This dialog therefore
 * explains the constraint rather than offering a control that cannot work.
 */
function InviteDialog({
  open,
  spaceId,
  onClose,
  onInvited,
}: {
  open: boolean;
  spaceId: string;
  onClose: () => void;
  onInvited: () => void;
}) {
  const router = useRouter();
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<string>('contributor');
  const [candidates, setCandidates] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setUserId('');
    setRole('contributor');
    setSearch('');
    setError('');

    const controller = new AbortController();
    let active = true;
    apiFetchEnvelope<{ data?: any[] }>('/api/v1/people', { signal: controller.signal })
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
      .catch(() => setCandidates([]));

    return () => {
      active = false;
      controller.abort();
    };
  }, [open]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return candidates.slice(0, 40);
    return candidates
      .filter(
        (c) =>
          c.name?.toLowerCase().includes(needle) ||
          c.username?.toLowerCase().includes(needle) ||
          c.email?.toLowerCase().includes(needle),
      )
      .slice(0, 40);
  }, [candidates, search]);

  const submit = async () => {
    if (!userId) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/v1/projects/${spaceId}/members`, {
        method: 'POST',
        body: { userId, role },
      });
      onInvited();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the member.');
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Invite people"
      description="Add an existing Klyro user to this space."
      width="max-w-lg"
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!userId || busy}
            loading={busy}
          >
            Add member
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Search people">
          {(id) => (
            <Input
              id={id}
              value={search}
              autoFocus
              placeholder="Name, username, or email"
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
        </Field>

        <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-line p-1">
          {filtered.length === 0 ? (
            <p className="px-2.5 py-6 text-center text-[12px] text-ink-muted">
              No matching people.
            </p>
          ) : (
            filtered.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => setUserId(person.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                  userId === person.id ? 'bg-primary-soft' : 'hover:bg-slate-50 dark:hover:bg-surface-hover'
                }`}
              >
                <Avatar name={person.name} avatarUrl={person.avatarUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink-primary">
                    {person.name || person.username}
                  </span>
                  <span className="block truncate text-[11px] text-ink-muted">
                    {person.email ?? `@${person.username}`}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>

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

        <p className="text-[11px] text-ink-muted">
          Need to invite someone outside Klyro?{' '}
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push('/organizations');
            }}
            className="font-semibold text-primary hover:underline"
          >
            Invite at the organization level
          </button>{' '}
          instead.
        </p>
      </div>
    </Dialog>
  );
}

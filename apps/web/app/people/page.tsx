'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users as UsersIcon, Search, ArrowRight } from 'lucide-react';
import { Button } from '@/components/spaces/ui/Button';
import { Input } from '@/components/spaces/ui/Input';
import { Avatar } from '@/components/spaces/ui/Avatar';
import { Tag } from '@/components/spaces/ui/Badge';
import { EmptyState, ErrorState, SkeletonRows } from '@/components/spaces/ui/States';
import { apiFetchEnvelope, useDebounced } from '@/components/spaces/lib/api';
import { useAuth } from '@/lib/auth-context';

interface Person {
  id: string;
  name?: string | null;
  username?: string;
  headline?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  location?: string | null;
  isVerified?: boolean;
  skills?: string[];
  teams?: string[];
  role?: string;
}

const PAGE_LIMIT = 50;

/**
 * Revamp §4.1 lists People as primary navigation. This is the directory of
 * everyone the viewer shares a workspace or organization with — server-filtered,
 * debounced, and permission-scoped by the endpoint itself.
 */
export default function PeoplePage() {
  const router = useRouter();
  const { user } = useAuth();

  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const debounced = useDebounced(search, 250);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    const params = new URLSearchParams({ limit: String(PAGE_LIMIT) });
    if (user?.workspaceId) params.set('workspaceId', user.workspaceId);
    if (debounced.trim()) params.set('q', debounced.trim());

    apiFetchEnvelope<{ data?: Person[] }>(`/api/v1/people?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((json) => {
        if (active) setPeople(Array.isArray(json?.data) ? json.data : []);
      })
      .catch((err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load people');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [debounced, user?.workspaceId, nonce]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="border-b border-line-soft px-6 py-5">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-xl font-bold tracking-tight text-ink-primary">People</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
            Everyone you share a workspace with. Open a profile to see their work, or add
            them to a space.
          </p>

          <div className="relative mt-4 min-w-[200px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, title, or team…"
              aria-label="Search people"
              className="h-9 pl-9"
            />
          </div>
        </div>
      </div>

      <div className="flex-1 px-6 py-5">
        <div className="mx-auto max-w-6xl">
          {error && people.length === 0 ? (
            <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
          ) : loading ? (
            <div className="overflow-hidden rounded-xl border border-line bg-white dark:bg-surface-raised">
              <SkeletonRows rows={6} columns={2} />
            </div>
          ) : people.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="h-5 w-5" />}
              title={search.trim() ? 'No matching people' : 'No people yet'}
              body={
                search.trim()
                  ? `Nobody matches “${search.trim()}”.`
                  : 'People appear here once they share a workspace or organization with you.'
              }
              action={
                search.trim() ? (
                  <Button variant="secondary" onClick={() => setSearch('')}>
                    Clear search
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {people.map((person) => (
                  <button
                    key={String(person.id)}
                    type="button"
                    onClick={() => router.push(`/u/${person.username}`)}
                    className="flex flex-col items-start gap-2 rounded-xl border border-line bg-white p-4 text-left transition hover:border-line-strong hover:shadow-sm dark:bg-surface-raised"
                  >
                    <div className="flex w-full items-center gap-2.5">
                      <Avatar
                        name={person.name}
                        avatarUrl={person.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink-primary">
                          {person.name || person.username}
                        </p>
                        {person.username ? (
                          <p className="truncate text-[11px] text-ink-muted">
                            @{person.username}
                          </p>
                        ) : null}
                      </div>
                      {person.isVerified ? (
                        <Tag tone="primary">Verified</Tag>
                      ) : null}
                    </div>

                    {person.jobTitle || person.headline ? (
                      <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-secondary">
                        {person.jobTitle || person.headline}
                      </p>
                    ) : null}

                    {person.teams && person.teams.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {person.teams.slice(0, 3).map((team) => (
                          <Tag key={team}>{team}</Tag>
                        ))}
                        {person.teams.length > 3 ? (
                          <Tag>+{person.teams.length - 3}</Tag>
                        ) : null}
                      </div>
                    ) : null}

                    <span className="mt-auto inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-primary">
                      View profile
                      <ArrowRight className="h-3 w-3" aria-hidden />
                    </span>
                  </button>
                ))}
              </div>

              <p className="mt-4 text-center text-[11px] text-ink-muted">
                {people.length} {people.length === 1 ? 'person' : 'people'}
                {people.length >= PAGE_LIMIT ? ` (showing the first ${PAGE_LIMIT})` : ''}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

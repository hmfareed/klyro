'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { KlyroAvatar } from '@/components/profile/KlyroAvatar';

function dayKey(d: Date): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((startOfToday - t) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return 'This week';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** §40 — renders one activity verb as a readable sentence. */
function describe(event: any): string {
  const actor = event.actor?.name || 'Someone';
  const title = event.entityTitle || 'this team';
  const who = event.meta?.targetUserId ? 'A member' : null;
  switch (event.verb) {
    case 'team.created':
      return `${actor} created ${title}`;
    case 'team.updated':
      return `${actor} updated the team settings`;
    case 'team.joined':
      return `${actor} joined ${title}`;
    case 'team.member_added':
      return `${actor} added ${who ? 'a member' : 'members'} to ${title}`;
    case 'team.member_removed':
      return `${actor} removed ${who ? 'a member' : 'a member'} from ${title}`;
    case 'team.role_changed':
      return `${actor} changed a member’s role to ${event.meta?.to || 'member'}`;
    case 'team.ownership_transferred':
      return `${actor} transferred ownership of ${title}`;
    case 'team.project_added':
      return `${actor} linked ${event.meta?.projectName || 'a project'} to ${title}`;
    case 'team.project_removed':
      return `${actor} unlinked ${event.meta?.projectName || 'a project'} from ${title}`;
    default:
      return `${actor} updated ${title}`;
  }
}

export function TeamActivity({ teamId }: { teamId: string }) {
  const [events, setEvents] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (next?: string | null) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ limit: '30' });
        if (next) params.set('cursor', next);
        const res = await fetch(`/api/v1/teams/${teamId}/activity?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not load activity');
        setEvents((prev) => (next ? [...prev, ...(json.data || [])] : json.data || []));
        setCursor(json.nextCursor || null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [teamId]
  );

  useEffect(() => {
    load();
  }, [load]);

  if (loading && events.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (error) {
    return <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{error}</p>;
  }

  if (events.length === 0) {
    return <p className="text-xs text-slate-400 text-center py-12">No team activity yet.</p>;
  }

  // §40 — grouped by day.
  const groups: { key: string; items: any[] }[] = [];
  for (const e of events) {
    const key = dayKey(new Date(e.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, items: [e] });
  }

  return (
    <div className="max-w-2xl space-y-5">
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{g.key}</h3>
          <ul className="bg-white border border-[#E5EAF2] rounded-2xl overflow-hidden divide-y divide-[#F4F7FB]">
            {g.items.map((e) => (
              <li key={e.id} className="px-4 py-3 flex items-start gap-3">
                <KlyroAvatar user={e.actor} size="xs" className="mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-700">{describe(e)}</p>
                  {e.meta?.projectName && e.verb.startsWith('team.project') && (
                    <p className="text-[10px] text-slate-400 mt-0.5">{e.meta.projectName}</p>
                  )}
                </div>
                <time className="text-[10px] text-slate-400 flex-shrink-0 mt-0.5">
                  {new Date(e.createdAt).toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {cursor && (
        <button
          type="button"
          onClick={() => load(cursor)}
          disabled={loading}
          className="w-full py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60 transition"
        >
          {loading ? 'Loading…' : 'Load earlier activity'}
        </button>
      )}
    </div>
  );
}

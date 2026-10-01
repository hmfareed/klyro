'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  MoreHorizontal,
  UserPlus,
  Link2,
  ArrowLeft,
  Search,
  Loader2,
  Check,
  X,
  Palette,
} from 'lucide-react';

interface FoundUser {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl: string;
}

interface SpaceHeaderMenuProps {
  project: any;
  onOpenShare: () => void;
  onProjectUpdated?: (project: any) => void;
}

const SPACE_COLORS = [
  '#2563EB', '#0284C7', '#059669', '#D97706', '#DC2626', '#7C3AED',
  '#DB2777', '#4B5563', '#0D9488', '#65A30D', '#EA580C', '#9333EA',
];

/**
 * "..." menu beside the space name: Add people (search by email or username),
 * Set space color, plus a shortcut to the full Share & keys dialog.
 */
export function SpaceHeaderMenu({ project, onOpenShare, onProjectUpdated }: SpaceHeaderMenuProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'menu' | 'add' | 'color'>('menu');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoundUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<FoundUser | null>(null);
  const [role, setRole] = useState('contributor');
  const [adding, setAdding] = useState(false);
  const [savingColor, setSavingColor] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const projectId = project?.id || project?._id;

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setMode('menu');
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        setMode('menu');
      }
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open ]);

  // Reset the form every time the popup opens.
  useEffect(() => {
    if (open) {
      setMode('menu');
      setQuery('');
      setResults([]);
      setSelected(null);
      setRole('contributor');
      setFeedback(null);
    }
  }, [open ]);

  // Debounced user search (matches email, username, or name).
  useEffect(() => {
    const q = query.trim();
    if (mode !== 'add' || q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/users/search?q=${encodeURIComponent(q)}&limit=8`);
        const json = await res.json();
        setResults(res.ok === false ? [] : json.data || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, mode]);

  const handleAdd = async () => {    if (!selected || !projectId || adding) return;
    setAdding(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selected.id, role }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || 'Could not add this person.' });
        return;
      }
      setFeedback({
        ok: true,
        text: `${selected.name || selected.username} was added to ${project?.name || 'the space'}.`,
      });
      setSelected(null);
      setQuery('');
      setResults([]);
    } catch (err: any) {
      setFeedback({ ok: false, text: err.message || 'Could not add this person.' });
    } finally {
      setAdding(false);
    }
  };

  const handleSetColor = async (color: string) => {
    if (!projectId || savingColor || project?.color === color) return;
    setSavingColor(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ color }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error?.message || json.error || 'Could not update color.' });
        return;
      }
      onProjectUpdated?.(json.data || { ...project, color });
      setFeedback({ ok: true, text: 'Space color updated.' });
    } catch (err: any) {
      setFeedback({ ok: false, text: err.message || 'Could not update color.' });
    } finally {
      setSavingColor(false);
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Space options"
        aria-label="Space options"
        aria-expanded={open}
        className={`p-1.5 rounded-lg transition shrink-0 ${
          open
            ? 'bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-white'
            : 'hover:bg-slate-50 dark:hover:bg-zinc-900 text-slate-500 dark:text-zinc-400'
        }`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-40 w-80 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden">
          {mode === 'menu' ? (
            <div className="p-1.5">
              <button
                type="button"
                onClick={() => setMode('add')}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
              >
                <UserPlus className="w-4 h-4 text-[#0C66E4]" />
                <span>Add people</span>
              </button>
              <p className="px-3 pb-1 text-[11px] text-slate-400 dark:text-zinc-500">
                Invite by email or username
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode('color');
                  setFeedback(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
              >
                <Palette className="w-4 h-4 text-[#0C66E4]" />
                <span>Set space color</span>
                <span
                  className="ml-auto w-5 h-5 rounded-md border border-black/10 shrink-0"
                  style={{ backgroundColor: project?.color || '#2563EB' }}
                />
              </button>
              <div className="my-1 border-t border-[#EDF1F7] dark:border-zinc-800" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenShare();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
              >
                <Link2 className="w-4 h-4 text-slate-400" />
                <span>Share &amp; keys…</span>
              </button>
            </div>
          ) : (
            <div className="p-3">
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('menu');
                    setFeedback(null);
                  }}
                  aria-label="Back to space options"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <p className="text-[13px] font-bold text-slate-900 dark:text-white">
                  Add people to {project?.name || 'this space'}
                </p>
              </div>

              {selected ? (
                <div className="flex items-center gap-2 px-2.5 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl">
                  <span className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0">
                    {selected.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selected.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      (selected.name || selected.username || '?').slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs font-bold text-slate-800 dark:text-white truncate">
                      {selected.name}
                    </span>
                    <span className="block text-[11px] text-slate-400 truncate">
                      @{selected.username || selected.email}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setFeedback(null);
                    }}
                    aria-label="Clear selected person"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 dark:hover:bg-zinc-700 transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by email or username…"
                    autoFocus
                    className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl pl-9 pr-3 py-2 text-[13px] text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0C66E4] transition"
                  />
                  {searching && (
                    <Loader2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 animate-spin" />
                  )}
                </div>
              )}

              {!selected && query.trim().length >= 2 && !searching && (
                <div className="mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-100 dark:border-zinc-800 divide-y divide-slate-50 dark:divide-zinc-800/60">
                  {results.length === 0 ? (
                    <p className="px-3 py-2.5 text-xs text-slate-400">
                      No Klyro account matches “{query.trim()}”. They need to sign up first.
                    </p>
                  ) : (
                    results.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelected(u);
                          setFeedback(null);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800 transition text-left"
                      >
                        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0">
                          {u.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={u.avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : mode === 'color' ? (
            <div className="p-3">
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('menu');
                    setFeedback(null);
                  }}
                  aria-label="Back to space options"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <p className="text-[13px] font-bold text-slate-900 dark:text-white">
                  Space color
                </p>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {SPACE_COLORS.map((c) => {
                  const active = (project?.color || '').toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleSetColor(c)}
                      disabled={savingColor}
                      title={c}
                      aria-label={`Set space color to ${c}`}
                      className={`aspect-square rounded-xl border-2 transition flex items-center justify-center disabled:opacity-60 ${
                        active
                          ? 'border-[#0C66E4] ring-2 ring-[#0C66E4]/20'
                          : 'border-black/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
              {savingColor && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…
                </p>
              )}
              {feedback && (
                <p
                  className={`mt-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                    feedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          ) : (
                            (u.name || u.username || '?').slice(0, 1).toUpperCase()
                          )}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-bold text-slate-800 dark:text-white truncate">
                            {u.name}
                          </span>
                          <span className="block text-[11px] text-slate-400 truncate">
                            @{u.username} · {u.email}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}

              <div className="mt-2.5 flex items-center gap-2">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  aria-label="Role for new member"
                  className="bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-[#0C66E4] capitalize shrink-0"
                >
                  <option value="viewer">Viewer</option>
                  <option value="contributor">Contributor</option>
                  <option value="maintainer">Maintainer</option>
                </select>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!selected || adding}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0C66E4] hover:bg-[#0B5BD3] disabled:opacity-40 text-white text-xs font-bold transition"
                >
                  {adding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>{adding ? 'Adding…' : 'Add to space'}</span>
                </button>
              </div>

              {feedback && (
                <p
                  className={`mt-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                    feedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

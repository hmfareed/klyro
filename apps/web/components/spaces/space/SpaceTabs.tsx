'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { SPACE_TABS, tabHref, type Space } from '../lib/space';
import { cn } from '@/lib/utils';

type TabKey = (typeof SPACE_TABS)[number]['key'];

const ORDER_KEY = (spaceId: string) => `klyro:space-tabs:order:${spaceId}`;
const LABELS_KEY = (spaceId: string) => `klyro:space-tabs:labels:${spaceId}`;
const HIDDEN_KEY = (spaceId: string) => `klyro:space-tabs:hidden:${spaceId}`;

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Revamp §7 — horizontal tab bar directly below the space header. One active
 * tab, blue text with a thin blue underline. Horizontally scrollable on narrow
 * screens (§23) rather than wrapping to a second row.
 *
 * Jira parity: hovering a tab swaps its leading icon for a three-dots button.
 * Clicking the dots opens Rename / Move tab left / Move tab right / Remove.
 * Order, custom labels and hidden tabs persist per-space in localStorage so the
 * layout survives reloads without a backend migration.
 */
export function SpaceTabs({
  spaceId,
  activeTab,
  space,
}: {
  spaceId: string;
  activeTab: string;
  space?: Space;
}) {
  const defaults = useMemo(() => SPACE_TABS.map((t) => t.key as TabKey), []);
  const [order, setOrder] = useState<TabKey[]>(defaults);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState<TabKey[]>([]);
  const [hovered, setHovered] = useState<TabKey | null>(null);
  const [openMenu, setOpenMenu] = useState<TabKey | null>(null);
  const [renaming, setRenaming] = useState<TabKey | null>(null);
  const [draft, setDraft] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const closeRef = useRef<HTMLDivElement>(null);

  // Hydrate per-space prefs (order / labels / hidden) once mounted.
  useEffect(() => {
    setOrder(() => {
      const saved = readJSON<string[]>(ORDER_KEY(spaceId), []);
      if (!saved.length) return defaults;
      const known = new Set(defaults);
      const filtered = saved.filter((k) => known.has(k as TabKey)) as TabKey[];
      const missing = defaults.filter((k) => !filtered.includes(k));
      return [...filtered, ...missing];
    });
    setLabels(readJSON<Record<string, string>>(LABELS_KEY(spaceId), {}));
    setHidden(() => {
      const saved = readJSON<string[]>(HIDDEN_KEY(spaceId), []);
      return saved.filter((k) => (defaults as string[]).includes(k)) as TabKey[];
    });
    setOpenMenu(null);
    setRenaming(null);
    setRestoreOpen(false);
  }, [spaceId, defaults]);

  // Persist prefs.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ORDER_KEY(spaceId), JSON.stringify(order));
    } catch { /* quota / private mode — non-fatal */ }
  }, [order, spaceId]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LABELS_KEY(spaceId), JSON.stringify(labels));
    } catch { /* ignore */ }
  }, [labels, spaceId]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(HIDDEN_KEY(spaceId), JSON.stringify(hidden));
    } catch { /* ignore */ }
  }, [hidden, spaceId]);

  // Close open menus on outside click / Escape.
  useEffect(() => {
    if (!openMenu && !restoreOpen && !renaming) return;
    const onDown = (e: MouseEvent) => {
      if (!closeRef.current?.contains(e.target as Node)) {
        setOpenMenu(null);
        setRestoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setRestoreOpen(false);
        setRenaming(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu, restoreOpen, renaming]);

  const byKey = useMemo(() => {
    const map = new Map<string, (typeof SPACE_TABS)[number]>();
    for (const t of SPACE_TABS) map.set(t.key, t);
    return map;
  }, []);

  const visible = order.filter((k) => !hidden.includes(k));

  const move = (key: TabKey, dir: -1 | 1) => {
    setOrder((prev) => {
      const vis = prev.filter((k) => !hidden.includes(k));
      const idx = vis.indexOf(key);
      const swapWith = idx + dir;
      if (idx < 0 || swapWith < 0 || swapWith >= vis.length) return prev;
      const next = [...vis];
      const [item] = next.splice(idx, 1);
      next.splice(swapWith, 0, item!);
      // Keep any hidden keys pinned at the end in their previous relative order.
      const hiddenTail = prev.filter((k) => hidden.includes(k));
      return [...next, ...hiddenTail.filter((k) => !next.includes(k))];
    });
    setOpenMenu(null);
  };

  const startRename = (key: TabKey) => {
    setDraft(labels[key] ?? byKey.get(key)?.label ?? key);
    setRenaming(key);
    setOpenMenu(null);
  };

  const commitRename = () => {
    if (!renaming) return;
    const value = draft.trim().slice(0, 40);
    setLabels((prev) => {
      if (!value || value === byKey.get(renaming)?.label) {
        const { [renaming]: _drop, ...rest } = prev;
        return rest;
      }
      return { ...prev, [renaming]: value };
    });
    setRenaming(null);
  };

  const removeTab = (key: TabKey) => {
    setHidden((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setOpenMenu(null);
  };

  const restoreTab = (key: TabKey) => {
    setHidden((prev) => prev.filter((k) => k !== key));
    setRestoreOpen(false);
  };

  const resetAll = () => {
    setOrder(defaults);
    setLabels({});
    setHidden([]);
    setOpenMenu(null);
    setRestoreOpen(false);
    setRenaming(null);
  };

  return (
    <nav
      aria-label="Space sections"
      className="flex items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div ref={closeRef} className="flex items-center gap-1">
        {visible.map((key) => {
          const def = byKey.get(key);
          if (!def) return null;
          const { label: defaultLabel, path, Icon } = def;
          const label = labels[key] ?? defaultLabel;
          const active = activeTab === key;
          const isHover = hovered === key;
          const menuOpen = openMenu === key;
          const isRenaming = renaming === key;
          const visIndex = visible.indexOf(key);

          return (
            <div
              key={key}
              className="relative shrink-0"
              onMouseEnter={() => setHovered(key)}
              onMouseLeave={() => setHovered((h) => (h === key ? null : h))}
            >
              {isRenaming ? (
                <span className="flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5">
                  <input
                    autoFocus
                    value={draft}
                    maxLength={40}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setRenaming(null);
                    }}
                    aria-label={`Rename ${defaultLabel} tab`}
                    className="h-7 w-32 rounded-md border border-primary bg-white px-2 text-[13px] font-semibold text-ink-primary focus:outline-none focus:ring-2 focus:ring-primary/40 dark:bg-surface-raised"
                  />
                  <button
                    type="button"
                    onClick={commitRename}
                    aria-label="Save tab name"
                    className="rounded-md p-1 text-success hover:bg-slate-100 dark:hover:bg-surface-hover"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenaming(null)}
                    aria-label="Cancel rename"
                    className="rounded-md p-1 text-ink-muted hover:bg-slate-100 dark:hover:bg-surface-hover"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              ) : (
                <>
                  <Link
                    href={tabHref(spaceId, path)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5 text-[13px] font-semibold transition',
                      active
                        ? 'text-primary'
                        : 'text-ink-secondary hover:text-ink-primary',
                    )}
                  >
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center">
                      {isHover || menuOpen ? (
                        <MoreHorizontal
                          className="h-3.5 w-3.5 text-ink-muted"
                          aria-hidden
                        />
                      ) : (
                        <Icon className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </span>
                    {label}
                    {key === 'members' && space?.counters?.members ? (
                      <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-ink-muted dark:bg-surface-sunken">
                        {space.counters.members}
                      </span>
                    ) : null}
                    {active ? (
                      <span
                        className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
                        aria-hidden
                      />
                    ) : null}
                  </Link>

                  {/* Hover affordance: a real button sitting over the icon slot
                      (sibling of the link, not nested) so keyboard + screen
                      readers get a distinct "Tab options" control. */}
                  {isHover || menuOpen ? (
                    <button
                      type="button"
                      aria-label={`${label} tab options`}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOpenMenu((cur) => (cur === key ? null : key));
                      }}
                      onFocus={() => setHovered(key)}
                      className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-md bg-white/90 p-0.5 text-ink-secondary shadow-sm ring-1 ring-line transition hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-surface-raised"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  ) : null}
                </>
              )}

              {menuOpen && !isRenaming ? (
                <div
                  role="menu"
                  aria-label={`${label} tab options`}
                  className="absolute left-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lg dark:bg-surface-raised"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => startRename(key)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Rename
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={visIndex <= 0}
                    onClick={() => move(key, -1)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-surface-hover"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Move tab left
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={visIndex >= visible.length - 1}
                    onClick={() => move(key, 1)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-surface-hover"
                  >
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Move tab right
                  </button>
                  <div className="my-1 h-px bg-line-soft" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => removeTab(key)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                  >
                    <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}

        {/* Hidden tabs can be added back — mirrors Jira's "+" affordance. */}
        {hidden.length > 0 ? (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setRestoreOpen((v) => !v)}
              aria-label="Add tabs back"
              aria-haspopup="menu"
              aria-expanded={restoreOpen}
              title="Add tabs back"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
            {restoreOpen ? (
              <div
                role="menu"
                aria-label="Hidden tabs"
                className="absolute left-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-xl border border-line bg-white p-1 shadow-lg dark:bg-surface-raised"
              >
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  Hidden tabs
                </p>
                {hidden.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="menuitem"
                    onClick={() => restoreTab(k)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {labels[k] ?? byKey.get(k)?.label ?? k}
                  </button>
                ))}
                <div className="my-1 h-px bg-line-soft" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={resetAll}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-secondary transition hover:bg-slate-100 hover:text-ink-primary dark:hover:bg-surface-hover"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Reset tabs
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </nav>
  );
}

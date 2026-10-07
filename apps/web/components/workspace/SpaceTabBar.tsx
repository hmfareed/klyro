'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  LayoutGrid,
  BarChart3,
  List,
  Inbox,
  Headset,
  Columns3,
  GitBranch,
  Calendar,
  Package,
  Archive,
  Files,
  Code2,
  Users,
  Users2,
  Settings,
  Layers,
  MoreHorizontal,
  Pencil,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Plus,
  Check,
  X,
} from 'lucide-react';

export interface SpaceTabDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const DEFAULT_SPACE_TABS: SpaceTabDef[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'list', label: 'List', icon: List },
  { id: 'queues', label: 'Queues', icon: Inbox },
  { id: 'portal', label: 'Portal', icon: Headset },
  { id: 'board', label: 'Board', icon: Columns3 },
  { id: 'roadmap', label: 'Roadmap', icon: GitBranch },
  { id: 'backlog', label: 'Backlog', icon: Layers },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'components', label: 'Components', icon: Package },
  { id: 'archived', label: 'Archived', icon: Archive },
  { id: 'files', label: 'Files', icon: Files },
  { id: 'development', label: 'Development', icon: Code2 },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'teams', label: 'Teams', icon: Users2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

/** Personal-space tab set (Jira order): Backlog is independent, not under Board. */
export const PERSONAL_SPACE_TABS = ['overview', 'reports', 'board', 'list', 'backlog', 'roadmap'];

interface TabPrefs {
  order: string[];
  labels: Record<string, string>;
  hidden: string[];
}

function prefsKey(projectKey: string): string {
  return `klyro:spaceTabPrefs:${projectKey}`;
}

function loadPrefs(projectKey: string): TabPrefs {
  const fallback: TabPrefs = {
    order: DEFAULT_SPACE_TABS.map((t) => t.id),
    labels: {},
    hidden: [],
  };
  try {
    const raw = window.localStorage.getItem(prefsKey(projectKey));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const allIds = DEFAULT_SPACE_TABS.map((t) => t.id);
    const savedOrder = Array.isArray(parsed.order)
      ? parsed.order.filter((id: string) => allIds.includes(id))
      : [];
    // New tabs (from future releases) land at the end, never lost.
    const order = [...savedOrder, ...allIds.filter((id) => !savedOrder.includes(id))];
    return {
      order,
      labels: parsed.labels && typeof parsed.labels === 'object' ? parsed.labels : {},
      hidden: Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((id: string) => allIds.includes(id))
        : [],
    };
  } catch {
    return fallback;
  }
}

/** Fixed position for a portal popup anchored under an element. */
function anchorPos(el: HTMLElement, width: number): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  const x = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
  return { x, y: r.bottom + 6 };
}

interface SpaceTabBarProps {
  /** Stable per-space key for persisting order/labels/hidden (project id). */
  projectKey: string;
  spaceTab: string;
  onSelectTab: (id: string) => void;
  /**
   * Optional allowlist that also fixes display order (e.g. personal spaces:
   * Overview, Reports, Board, List, Backlog). Stored hide-prefs still apply
   * on top; the restore menu only offers allowlisted tabs.
   */
  visibleIds?: string[];
}

/**
 * Jira-style space tab bar: hovering a tab swaps its icon for a ••• button
 * that opens Rename / Move tab left / Move tab right / Remove. Menus render
 * in a portal so the tab bar's horizontal scroll never clips them.
 * Preferences persist per space. Removed tabs restore with the + button.
 */
export function SpaceTabBar({ projectKey, spaceTab, onSelectTab, visibleIds }: SpaceTabBarProps) {
  const [order, setOrder] = useState<string[]>(() => DEFAULT_SPACE_TABS.map((t) => t.id));
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState<string[]>([]);
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [menuTab, setMenuTab] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [renamingTab, setRenamingTab] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restorePos, setRestorePos] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLDivElement | null>(null);

  const byId = new Map(DEFAULT_SPACE_TABS.map((t) => [t.id, t]));
  const labelOf = (id: string) => labels[id] || byId.get(id)?.label || id;
  const allowed = visibleIds && visibleIds.length > 0 ? visibleIds.filter((id) => byId.has(id)) : null;
  // Allowlist dictates order; stored prefs (order/hidden) apply within it.
  const ordered = allowed || order;
  const visible = ordered.filter((id) => (!allowed || allowed.includes(id)) && !hidden.includes(id));
  const hiddenListed = hidden.filter((id) => !allowed || allowed.includes(id));

  const closeAll = () => {
    setMenuTab(null);
    setMenuPos(null);
    setRenamingTab(null);
    setRestoreOpen(false);
    setRestorePos(null);
  };

  // Load per-space prefs when the space changes.
  useEffect(() => {
    const prefs = loadPrefs(projectKey);
    setOrder(prefs.order);
    setLabels(prefs.labels);
    setHidden(prefs.hidden);
    closeAll();
  }, [projectKey]);

  // Persist prefs.
  useEffect(() => {
    try {
      window.localStorage.setItem(
        prefsKey(projectKey),
        JSON.stringify({ order, labels, hidden })
      );
    } catch {
      /* storage unavailable */
    }
  }, [projectKey, order, labels, hidden]);

  // If the active tab is hidden (e.g. prefs from another session), fall back.
  useEffect(() => {
    if (!visible.includes(spaceTab) && visible.length > 0) {
      onSelectTab(visible[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden, order, projectKey, spaceTab]);

  // Close popups on outside click / Escape / scroll (anchor moves otherwise).
  useEffect(() => {
    if (!menuTab && !restoreOpen) return;
    function onDocClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (menuRef.current?.contains(t) || restoreRef.current?.contains(t)) return;
      if (t.closest?.('[data-tab-menu-toggle]')) return;
      closeAll();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeAll();
    }
    function onScroll() {
      closeAll();
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [menuTab, restoreOpen]);

  const visibleIndexOf = (id: string) => visible.indexOf(id);

  const openMenu = (id: string, anchor: HTMLElement) => {
    setRestoreOpen(false);
    setRestorePos(null);
    setRenamingTab(null);
    if (menuTab === id) {
      setMenuTab(null);
      setMenuPos(null);
    } else {
      setMenuTab(id);
      setMenuPos(anchorPos(anchor, 208));
    }
  };

  const moveTab = (id: string, dir: -1 | 1) => {
    const vi = visibleIndexOf(id);
    const target = visible[vi + dir];
    if (vi < 0 || !target) return;
    setOrder((prev) => {
      const next = [...prev];
      const a = next.indexOf(id);
      const b = next.indexOf(target);
      if (a < 0 || b < 0) return prev;
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
  };

  const removeTab = (id: string) => {
    setHidden((prev) => (prev.includes(id) ? prev : [...prev, id]));
    closeAll();
    const remaining = visible.filter((v) => v !== id);
    if (spaceTab === id && remaining.length > 0) {
      onSelectTab(remaining[0]);
    }
  };

  const restoreTab = (id: string) => {
    setHidden((prev) => prev.filter((h) => h !== id));
    if (hidden.length <= 1) {
      setRestoreOpen(false);
      setRestorePos(null);
    }
  };

  const startRename = (id: string) => {
    setRenamingTab(id);
    setRenameValue(labelOf(id));
  };

  const commitRename = () => {
    if (!renamingTab) return;
    const value = renameValue.trim().slice(0, 30);
    const def = byId.get(renamingTab)?.label || renamingTab;
    setLabels((prev) => {
      const next = { ...prev };
      if (!value || value === def) delete next[renamingTab];
      else next[renamingTab] = value;
      return next;
    });
    closeAll();
  };

  const menuItemCls =
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left disabled:opacity-40 disabled:cursor-not-allowed';

  const menuId = menuTab ? byId.get(menuTab) : undefined;
  const menuVi = menuTab ? visibleIndexOf(menuTab) : -1;

  return (
    <>
      {visible.map((id) => {
        const def = byId.get(id);
        if (!def) return null;
        const Icon = def.icon;
        const active = spaceTab === id;
        const showDots = hoveredTab === id || menuTab === id;
        return (
          <div
            key={id}
            className="relative shrink-0"
            onMouseEnter={() => setHoveredTab(id)}
            onMouseLeave={() => setHoveredTab((prev) => (prev === id ? null : prev))}
          >
            <button
              type="button"
              onClick={() => onSelectTab(id)}
              className={`pb-2.5 transition relative whitespace-nowrap flex items-center gap-1.5 ${
                active
                  ? 'text-[#0C66E4] dark:text-white font-semibold'
                  : 'text-slate-500 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span
                className="w-4 h-4 shrink-0 inline-flex items-center justify-center rounded"
                data-tab-menu-toggle
                onClick={
                  showDots
                    ? (e) => {
                        e.stopPropagation();
                        openMenu(id, e.currentTarget as HTMLElement);
                      }
                    : undefined
                }
                title={showDots ? 'Tab options' : undefined}
              >
                {showDots ? (
                  <MoreHorizontal className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </span>
              {labelOf(id)}
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0C66E4] dark:bg-white rounded-full" />
              )}
            </button>
          </div>
        );
      })}

      {/* Restore removed tabs (Jira + pattern) */}
      {hiddenListed.length > 0 && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuTab(null);
              setMenuPos(null);
              if (restoreOpen) {
                setRestoreOpen(false);
                setRestorePos(null);
              } else {
                setRestoreOpen(true);
                setRestorePos(anchorPos(e.currentTarget as HTMLElement, 208));
              }
            }}
            title="Add tabs back"
            aria-label="Add tabs back"
            aria-expanded={restoreOpen}
            className="pb-2.5 text-slate-400 hover:text-[#0C66E4] transition flex items-center"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tab options menu — portalled so tab-bar scroll never clips it */}
      {typeof document !== 'undefined' &&
        menuTab &&
        menuPos &&
        menuId &&
        createPortal(
          <div
            ref={menuRef}
            style={{ left: menuPos.x, top: menuPos.y }}
            className="fixed z-[70] w-52 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl p-1.5"
          >
            {renamingTab === menuTab ? (
              <div className="p-1">
                <p className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Rename tab
                </p>
                <div className="flex items-center gap-1">
                  <input
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') closeAll();
                    }}
                    maxLength={30}
                    autoFocus
                    placeholder={menuId.label}
                    className="flex-1 min-w-0 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-800 dark:text-white focus:outline-none focus:border-[#0C66E4]"
                  />
                  <button
                    type="button"
                    onClick={commitRename}
                    aria-label="Save tab name"
                    className="p-1.5 rounded-lg bg-[#0C66E4] text-white hover:bg-[#0B5BD3] transition shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={closeAll}
                    aria-label="Cancel rename"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-zinc-800 transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => startRename(menuTab)}
                  className={menuItemCls}
                >
                  <Pencil className="w-4 h-4 text-slate-400" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  disabled={menuVi <= 0}
                  onClick={() => moveTab(menuTab, -1)}
                  className={menuItemCls}
                >
                  <ArrowLeft className="w-4 h-4 text-slate-400" />
                  <span>Move tab left</span>
                </button>
                <button
                  type="button"
                  disabled={menuVi < 0 || menuVi >= visible.length - 1}
                  onClick={() => moveTab(menuTab, 1)}
                  className={menuItemCls}
                >
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                  <span>Move tab right</span>
                </button>
                <div className="my-1 border-t border-[#EDF1F7] dark:border-zinc-800" />
                <button
                  type="button"
                  onClick={() => removeTab(menuTab)}
                  className={`${menuItemCls} !text-rose-600 dark:!text-rose-400`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              </>
            )}
          </div>,
          document.body
        )}

      {/* Restore menu — portalled for the same reason */}
      {typeof document !== 'undefined' &&
        restoreOpen &&
        restorePos &&
        createPortal(
          <div
            ref={restoreRef}
            style={{ left: restorePos.x, top: restorePos.y }}
            className="fixed z-[70] w-52 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl shadow-xl p-1.5"
          >
            <p className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Hidden tabs
            </p>
            {hiddenListed.map((hid) => {
              const def = byId.get(hid);
              if (!def) return null;
              const Icon = def.icon;
              return (
                <button
                  key={hid}
                  type="button"
                  onClick={() => restoreTab(hid)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition text-left"
                >
                  <Icon className="w-4 h-4 text-slate-400" />
                  <span className="flex-1 truncate">{labelOf(hid)}</span>
                  <Plus className="w-3.5 h-3.5 text-[#0C66E4]" />
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

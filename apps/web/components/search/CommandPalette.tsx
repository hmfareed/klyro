'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Search,
  Command,
  CornerDownLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Hash,
  FolderGit2,
  CheckSquare,
  User,
  Compass,
  Sparkles,
  Plus,
  X,
  MapPin,
  Loader2,
  Calendar,
  FileText,
  StickyNote,
  GitBranch,
  Keyboard,
  Moon,
  Sun,
  Layers,
  ShieldCheck,
  Clock,
  ExternalLink,
  Target,
  FolderPlus,
  Monitor,
  CheckCircle2,
  Circle,
  AlertCircle,
  Tag,
  Trash2,
} from 'lucide-react';
import type {
  GlobalSearchResponse,
  GlobalSearchResultItem,
  GlobalSearchCategory,
} from '@klyro/types';
import { useTheme } from '@/lib/theme-context';
import { Avatar } from '@/components/spaces/ui/Avatar';

export interface CommandPaletteProps {
  workspaceId?: string | null;
  isOpen?: boolean;
  open?: boolean; // Alias for isOpen
  onClose?: () => void;
  onOpenAiAssistant?: () => void;
  onOpenCreateTask?: () => void;
  onOpenCreateSpace?: () => void;
}

const CATEGORY_TABS: { id: GlobalSearchCategory | 'all'; label: string; icon: any }[] = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'task', label: 'Tasks', icon: CheckSquare },
  { id: 'project', label: 'Spaces', icon: FolderGit2 },
  { id: 'person', label: 'People', icon: User },
  { id: 'milestone', label: 'Milestones', icon: Target },
  { id: 'meeting', label: 'Meetings', icon: Calendar },
  { id: 'file', label: 'Files', icon: FileText },
  { id: 'note', label: 'Notes', icon: StickyNote },
  { id: 'channel', label: 'Channels', icon: Hash },
  { id: 'repository', label: 'Repos', icon: GitBranch },
  { id: 'action', label: 'Actions', icon: Plus },
  { id: 'navigation', label: 'Go to', icon: Compass },
];

const CATEGORY_DISPLAY_ORDER: GlobalSearchCategory[] = [
  'action',
  'task',
  'project',
  'milestone',
  'meeting',
  'person',
  'file',
  'note',
  'channel',
  'repository',
  'navigation',
];

const CATEGORY_LABELS: Record<GlobalSearchCategory, string> = {
  action: 'Quick Actions',
  task: 'Tasks & Work Items',
  project: 'Spaces & Projects',
  milestone: 'Milestones',
  meeting: 'Meetings & Agendas',
  person: 'Members & People',
  file: 'Files & Attachments',
  note: 'Sticky Notes',
  channel: 'Channels & Chat',
  repository: 'Connected Repositories',
  roadmap: 'Strategic Roadmaps',
  navigation: 'Navigation',
};

const CATEGORY_ICONS: Record<GlobalSearchCategory, any> = {
  action: Plus,
  navigation: Compass,
  task: CheckSquare,
  project: FolderGit2,
  channel: Hash,
  person: User,
  roadmap: MapPin,
  milestone: Target,
  meeting: Calendar,
  file: FileText,
  note: StickyNote,
  repository: GitBranch,
};

const RECENT_KEY = 'klyro:recentSearches';

export function CommandPalette({
  workspaceId: propWorkspaceId,
  isOpen: controlledIsOpen,
  open: controlledOpen,
  onClose: controlledOnClose,
  onOpenAiAssistant,
  onOpenCreateTask,
  onOpenCreateSpace,
}: CommandPaletteProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // Internal open state if not controlled
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen =
    controlledIsOpen !== undefined
      ? controlledIsOpen
      : controlledOpen !== undefined
      ? controlledOpen
      : internalIsOpen;
  const onClose = controlledOnClose || (() => setInternalIsOpen(false));

  // Resolved workspaceId
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    propWorkspaceId || null
  );

  useEffect(() => {
    if (propWorkspaceId) {
      setActiveWorkspaceId(propWorkspaceId);
      return;
    }
    // Fetch default workspace if not passed
    let active = true;
    fetch('/api/v1/workspaces', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        const list = json?.data ?? json;
        if (Array.isArray(list) && list.length > 0) {
          setActiveWorkspaceId(list[0]?.id ?? list[0]?._id ?? null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propWorkspaceId]);

  const [query, setQuery] = useState('');
  const [selectedTab, setSelectedTab] = useState<GlobalSearchCategory | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);
  const [cursor, setCursor] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [tookMs, setTookMs] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          setInternalIsOpen(true);
        }
      }
      // Single key 'c' outside inputs to create task
      else if (
        !isOpen &&
        e.key.toLowerCase() === 'c' &&
        !['input', 'textarea'].includes((e.target as HTMLElement)?.tagName?.toLowerCase()) &&
        !(e.target as HTMLElement)?.isContentEditable
      ) {
        // Only if not holding modifier keys
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          if (onOpenCreateTask) {
            onOpenCreateTask();
          } else {
            window.dispatchEvent(new CustomEvent('klyro:open-create-task'));
          }
        }
      }
      // Escape
      else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onOpenCreateTask]);

  // Listen for custom trigger event
  useEffect(() => {
    const handleOpenEvent = () => setInternalIsOpen(true);
    window.addEventListener('klyro:open-search', handleOpenEvent);
    return () => window.removeEventListener('klyro:open-search', handleOpenEvent);
  }, []);

  // Load recent searches on open
  useEffect(() => {
    if (isOpen) {
      try {
        const stored = JSON.parse(window.localStorage.getItem(RECENT_KEY) || '[]');
        setRecentSearches(Array.isArray(stored) ? stored : []);
      } catch {
        setRecentSearches([]);
      }
      setQuery('');
      setSelectedTab('all');
      setCursor(0);
      setTookMs(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const saveRecentSearch = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed || trimmed.length < 2) return;
    setRecentSearches((prev) => {
      const updated = [trimmed, ...prev.filter((t) => t.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch {}
  }, []);

  const removeRecentSearch = useCallback((term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches((prev) => {
      const updated = prev.filter((t) => t !== term);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  // Fetch search data
  const performSearch = useCallback(
    async (q: string, categoryFilter: GlobalSearchCategory | 'all') => {
      if (!activeWorkspaceId) return;
      setLoading(true);
      const start = Date.now();
      try {
        const url = new URL('/api/v1/search', window.location.origin);
        url.searchParams.set('workspaceId', activeWorkspaceId);
        if (q.trim()) url.searchParams.set('q', q.trim());
        if (categoryFilter !== 'all') {
          url.searchParams.set('categories', categoryFilter);
        }
        url.searchParams.set('limit', '25');

        const res = await fetch(url.toString());
        if (res.ok) {
          const json = await res.json();
          setData(json.data);
          setTookMs(json.data?.tookMs ?? (Date.now() - start));
          setCursor(0);
        }
      } catch (err) {
        console.error('Search request failed', err);
      } finally {
        setLoading(false);
      }
    },
    [activeWorkspaceId]
  );

  // Debounced search trigger
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      performSearch(query, selectedTab);
    }, 120);
    return () => clearTimeout(timer);
  }, [query, selectedTab, isOpen, performSearch]);

  // Flattened results for cursor navigation
  const visibleCategories = useMemo(() => {
    if (selectedTab !== 'all') {
      return [selectedTab];
    }
    return CATEGORY_DISPLAY_ORDER;
  }, [selectedTab]);

  const flatItems = useMemo(() => {
    if (!data?.results) return [];
    const items: GlobalSearchResultItem[] = [];
    for (const cat of visibleCategories) {
      const list = data.results[cat] || [];
      for (const item of list) {
        items.push(item);
      }
    }
    return items;
  }, [data, visibleCategories]);

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector('[data-active="true"]') as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [cursor]);

  // Execute selected item
  const handleSelect = useCallback(
    (item: GlobalSearchResultItem) => {
      if (query.trim()) {
        saveRecentSearch(query);
      }
      onClose();

      // Action Handlers
      if (item.category === 'action') {
        const actionType = item.meta?.action || item.id;
        switch (actionType) {
          case 'open-create-task':
          case 'action-new-task':
            if (onOpenCreateTask) {
              onOpenCreateTask();
            } else {
              window.dispatchEvent(new CustomEvent('klyro:open-create-task'));
            }
            return;
          case 'open-create-project':
          case 'action-new-project':
            if (onOpenCreateSpace) {
              onOpenCreateSpace();
            } else {
              window.dispatchEvent(new CustomEvent('klyro:open-create-space'));
              router.push('/spaces');
            }
            return;
          case 'open-create-channel':
          case 'action-new-channel':
            router.push('/workspace?action=create-channel');
            return;
          case 'open-ai-assistant':
          case 'action-open-ai':
            if (onOpenAiAssistant) {
              onOpenAiAssistant();
            } else {
              window.dispatchEvent(new CustomEvent('klyro:open-ai-assistant'));
            }
            return;
          case 'toggle-theme':
          case 'action-toggle-theme':
            setTheme(theme === 'dark' ? 'light' : 'dark');
            return;
          case 'open-shortcuts':
          case 'action-open-shortcuts':
            router.push('/settings/shortcuts');
            return;
          case 'open-bookmarks':
          case 'action-open-bookmarks':
            window.dispatchEvent(new CustomEvent('klyro:open-bookmarks'));
            return;
          default:
            break;
        }
      }

      if (item.url && !item.url.startsWith('#')) {
        router.push(item.url);
      }
    },
    [
      query,
      saveRecentSearch,
      onClose,
      router,
      onOpenCreateTask,
      onOpenCreateSpace,
      onOpenAiAssistant,
      theme,
      setTheme,
    ]
  );

  // Keyboard Navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setCursor((prev) => (prev + 1) % flatItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setCursor((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = flatItems[cursor];
      if (current) {
        handleSelect(current);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Cycle tabs
      const currentIndex = CATEGORY_TABS.findIndex((t) => t.id === selectedTab);
      const nextIndex = e.shiftKey
        ? (currentIndex - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length
        : (currentIndex + 1) % CATEGORY_TABS.length;
      setSelectedTab(CATEGORY_TABS[nextIndex].id);
    } else if (e.key === 'Backspace' && query === '' && selectedTab !== 'all') {
      e.preventDefault();
      setSelectedTab('all');
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  let runningIndex = 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Search & Command Palette"
      className="fixed inset-0 z-[120] flex items-start justify-center p-4 pt-[7vh] sm:pt-[10vh] bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200 dark:border-zinc-800 gap-3 bg-white dark:bg-[#18181B]">
          <Search className="w-5 h-5 text-slate-400 dark:text-zinc-500 shrink-0" />

          {/* Active filter badge chip */}
          {selectedTab !== 'all' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 shrink-0">
              {CATEGORY_TABS.find((t) => t.id === selectedTab)?.label}
              <button
                type="button"
                onClick={() => setSelectedTab('all')}
                className="hover:text-blue-900 dark:hover:text-white"
                title="Clear category filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedTab !== 'all'
                ? `Search ${CATEGORY_TABS.find((t) => t.id === selectedTab)?.label.toLowerCase()}...`
                : 'Type a command or search tasks, spaces, people, meetings, files...'
            }
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none min-w-0"
          />

          {loading && <Loader2 className="w-4 h-4 text-slate-400 animate-spin shrink-0" />}

          {query && !loading && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition"
              title="Clear input"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {tookMs !== null && query.trim() !== '' && !loading && (
            <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400 dark:text-zinc-500 shrink-0">
              {tookMs}ms
            </span>
          )}

          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded shrink-0">
            Esc
          </kbd>
        </div>

        {/* Category Tabs Pill Bar */}
        <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-900/40 overflow-x-auto scrollbar-none">
          {CATEGORY_TABS.map((tab) => {
            const isActive = selectedTab === tab.id;
            const Icon = tab.icon;
            const count =
              tab.id === 'all'
                ? data?.totalCount
                : data?.results?.[tab.id as GlobalSearchCategory]?.length;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTab(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {typeof count === 'number' && count > 0 && (
                  <span
                    className={`ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? 'bg-slate-800 text-slate-200 dark:bg-zinc-200 dark:text-zinc-800'
                        : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Results Stream */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-zinc-800/50"
        >
          {/* Recent Searches (when query is empty and on 'all' tab) */}
          {query.trim() === '' && selectedTab === 'all' && recentSearches.length > 0 && (
            <div className="py-2 px-1">
              <div className="flex items-center justify-between px-2.5 pb-1.5">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  <Clock className="w-3 h-3" />
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-[10px] text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 px-2 py-1">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 transition"
                  >
                    <span>{term}</span>
                    <span
                      onClick={(e) => removeRecentSearch(term, e)}
                      className="text-slate-400 hover:text-red-500 dark:hover:text-red-400"
                      title="Remove term"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Empty search state */}
          {flatItems.length === 0 && !loading && (
            <div className="py-14 text-center px-4">
              <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800/80 flex items-center justify-center mx-auto mb-2 text-slate-400 dark:text-zinc-500">
                <Search className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                {query.trim() ? `No results found for "${query}"` : 'No items match your filter'}
              </p>
              <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 max-w-sm mx-auto">
                {query.trim()
                  ? 'Try checking for typos, searching for a task key (e.g. KLY-12), or broadening your search terms.'
                  : 'Start typing to search tasks, spaces, roadmaps, meetings, files, and members.'}
              </p>
              {selectedTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedTab('all')}
                  className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-block"
                >
                  Show all categories
                </button>
              )}
            </div>
          )}

          {/* Categorized Result Groups */}
          {visibleCategories.map((cat) => {
            const items = data?.results?.[cat] || [];
            if (items.length === 0) return null;

            return (
              <div key={cat} className="py-2 first:pt-1 last:pb-1">
                <div className="px-3 py-1 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    {CATEGORY_LABELS[cat] ?? cat}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 font-mono">
                    {items.length}
                  </span>
                </div>

                <div className="space-y-0.5 mt-1">
                  {items.map((item) => {
                    const thisIndex = runningIndex++;
                    const isSelected = thisIndex === cursor;

                    return (
                      <button
                        key={`${item.category}-${item.id}`}
                        type="button"
                        data-active={isSelected ? 'true' : 'false'}
                        onClick={() => handleSelect(item)}
                        onMouseEnter={() => setCursor(thisIndex)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition group ${
                          isSelected
                            ? 'bg-blue-600 text-white font-medium shadow-xs'
                            : 'text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/70'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Item Icon / Avatar / Glyph */}
                          <ItemGlyph item={item} isSelected={isSelected} />

                          {/* Content */}
                          <div className="min-w-0 flex-1 truncate">
                            <div className="flex items-center gap-2">
                              {item.key && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                    isSelected
                                      ? 'bg-blue-700 text-white'
                                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700'
                                  }`}
                                >
                                  {item.key}
                                </span>
                              )}
                              <span
                                className={`text-xs font-semibold truncate ${
                                  isSelected ? 'text-white' : 'text-slate-900 dark:text-zinc-100'
                                }`}
                              >
                                {item.title}
                              </span>
                            </div>

                            {item.subtitle && (
                              <p
                                className={`text-[11px] truncate mt-0.5 ${
                                  isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-zinc-400'
                                }`}
                              >
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right side cue / shortcut */}
                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          {item.meta?.shortcut && (
                            <kbd
                              className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                                isSelected
                                  ? 'bg-blue-700 text-white border-blue-500'
                                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                              }`}
                            >
                              {item.meta.shortcut}
                            </kbd>
                          )}

                          {isSelected ? (
                            <div className="flex items-center gap-1 text-[11px] font-medium text-blue-100">
                              <span>Open</span>
                              <CornerDownLeft className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 transition" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="font-mono font-bold text-slate-700 dark:text-zinc-300">↑↓</kbd>{' '}
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono font-bold text-slate-700 dark:text-zinc-300">↵</kbd> Select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono font-bold text-slate-700 dark:text-zinc-300">Tab</kbd>{' '}
              Filter category
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono font-bold text-slate-700 dark:text-zinc-300">Esc</kbd> Close
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Command className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-slate-600 dark:text-zinc-400">Klyro Command Bar</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function ItemGlyph({ item, isSelected }: { item: GlobalSearchResultItem; isSelected: boolean }) {
  if (item.category === 'person') {
    return (
      <Avatar
        name={item.title}
        avatarUrl={item.meta?.avatarUrl}
        size="sm"
        className="shrink-0"
      />
    );
  }

  if (item.category === 'project') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
        }`}
      >
        <FolderGit2 className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'task') {
    const status = item.meta?.status;
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : status === 'done'
            ? 'bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400 border border-green-200 dark:border-green-800'
            : status === 'in_progress'
            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
            : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
        }`}
      >
        {status === 'done' ? (
          <CheckCircle2 className="w-4 h-4" />
        ) : (
          <CheckSquare className="w-4 h-4" />
        )}
      </div>
    );
  }

  if (item.category === 'milestone') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60'
        }`}
      >
        <Target className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'meeting') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60'
        }`}
      >
        <Calendar className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'file') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
        }`}
      >
        <FileText className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'note') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-yellow-50 text-yellow-600 dark:bg-yellow-950/60 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800/60'
        }`}
      >
        <StickyNote className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'channel') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
        }`}
      >
        <Hash className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'repository') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700'
        }`}
      >
        <GitBranch className="w-4 h-4" />
      </div>
    );
  }

  if (item.category === 'action') {
    return (
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-blue-700 text-white'
            : 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60'
        }`}
      >
        <Sparkles className="w-4 h-4" />
      </div>
    );
  }

  const FallbackIcon = CATEGORY_ICONS[item.category] || Compass;
  return (
    <div
      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
        isSelected
          ? 'bg-blue-700 text-white'
          : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
      }`}
    >
      <FallbackIcon className="w-4 h-4" />
    </div>
  );
}
